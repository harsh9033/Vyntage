"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleRequestOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(response.message);
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, otp, newPassword }),
      });
      router.push("/login?reset=success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="form-card auth-card">
      <p className="eyebrow">Account recovery</p>
      <h1 className="page-heading">Reset your password</h1>
      <p className="muted auth-subtitle">
        {step === "email"
          ? "Enter your account email and we'll send you a 6-digit code."
          : `Enter the 6-digit code sent to ${email} and choose a new password.`}
      </p>

      {message && <p className="auth-notice">{message}</p>}
      {error && <p className="error-message" role="alert">{error}</p>}

      {step === "email" ? (
        <form onSubmit={handleRequestOtp} className="auth-form">
          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <button type="submit" disabled={loading} className="form-submit auth-recovery-submit">
            {loading ? "Sending code..." : "Send Reset Code"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="auth-form">
          <div className="auth-field">
            <label htmlFor="otp">6-Digit Code</label>
            <input id="otp" type="text" required maxLength={6} pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" className="auth-otp-input" />
          </div>
          <div className="auth-field">
            <label htmlFor="new-password">New Password</label>
            <input id="new-password" type="password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Min 8 characters" autoComplete="new-password" />
          </div>
          <button type="submit" disabled={loading} className="form-submit auth-recovery-submit">
            {loading ? "Updating password..." : "Update Password"}
          </button>
        </form>
      )}

      <p className="auth-footer">Remembered it? <Link className="auth-inline-link" href="/login">Back to login</Link></p>
    </section>
  );
}
