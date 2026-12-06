"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { registerSchema } from "@marketplace/shared";
import { apiFetch } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState("");

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const form = new FormData(event.currentTarget);
    const candidate = {
      username: String(form.get("username") || ""), email: String(form.get("email") || ""), password: String(form.get("password") || ""),
      phone: String(form.get("phone") || ""), address: {
        fullName: String(form.get("addressName") || ""), line1: String(form.get("line1") || ""), line2: String(form.get("line2") || ""),
        city: String(form.get("city") || ""), state: String(form.get("state") || ""), pincode: String(form.get("pincode") || ""), country: String(form.get("country") || "India"),
      },
    };
    const parsed = registerSchema.safeParse(candidate);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Please check the details."); return; }
    setPending(true);
    try {
      const result = await apiFetch<{ requiresVerification: boolean; email: string }>("/api/auth/register", { method: "POST", body: JSON.stringify(parsed.data) });
      setVerificationEmail(result.email);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create your account.");
    }
    finally { setPending(false); }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    try {
      await apiFetch("/api/auth/verify-otp", { method: "POST", body: JSON.stringify({ email: verificationEmail, otp }) });
      const params = new URLSearchParams(window.location.search);
      const next = params.get("redirect") || params.get("next");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify this code.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setPending(true); setError(""); setNotice("");
    try {
      await apiFetch("/api/auth/resend-otp", { method: "POST", body: JSON.stringify({ email: verificationEmail }) });
      setNotice("A new verification code was sent.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not resend the code.");
    } finally {
      setPending(false);
    }
  }

  return <section className="form-card auth-card signup-card">
    <p className="eyebrow">Make room for a good find</p><h1 className="page-heading">{verificationEmail ? "Verify your email" : "Join Vyntage"}</h1>
    {verificationEmail ? <>
      <p className="muted auth-subtitle">Enter the six-digit code sent to {verificationEmail}.</p>
      <form className="auth-form" onSubmit={verify}>
      <div className="auth-field">
        <label htmlFor="otp">Email verification code</label>
        <input id="otp" className="auth-input auth-otp-input" placeholder="Enter 6-digit code" value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} />
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="muted">{notice}</p>}
      <button className="form-submit" type="submit" disabled={pending || otp.length !== 6}>{pending ? "Verifying…" : "Verify email"}</button>
      <div className="auth-resend-row">
        <button className="auth-link-button" type="button" onClick={resend} disabled={pending}>Resend code</button>
      </div>
    </form>
    </> : <form onSubmit={createAccount}>
      <label htmlFor="username">Username</label><input id="username" name="username" required minLength={3} maxLength={20} autoComplete="username" />
      <label htmlFor="email">Email address</label><input id="email" name="email" type="email" required autoComplete="email" />
      <label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      <label htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" required pattern="[6-9][0-9]{9}" maxLength={10} autoComplete="tel" />
      <h2 className="signup-subheading">Delivery address</h2>
      <label htmlFor="addressName">Recipient name</label><input id="addressName" name="addressName" required autoComplete="name" />
      <label htmlFor="line1">Address line 1</label><input id="line1" name="line1" required autoComplete="address-line1" />
      <label htmlFor="line2">Address line 2 (optional)</label><input id="line2" name="line2" autoComplete="address-line2" />
      <div className="form-row"><div><label htmlFor="city">City</label><input id="city" name="city" required autoComplete="address-level2" /></div><div><label htmlFor="state">State</label><input id="state" name="state" required autoComplete="address-level1" /></div></div>
      <div className="form-row"><div><label htmlFor="pincode">PIN code</label><input id="pincode" name="pincode" required pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" /></div><div><label htmlFor="country">Country</label><input id="country" name="country" required defaultValue="India" autoComplete="country-name" /></div></div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="form-submit" type="submit" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
    </form>}
    <p className="auth-footer">Already have an account? <Link className="text-link" href="/login">Log in</Link></p>
  </section>;
}
