"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { loginSchema, LoginInput } from "@marketplace/shared";
import { ApiError, apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify(values) });
      const params = new URLSearchParams(window.location.search);
      const next = params.get("redirect") || params.get("next");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setVerificationEmail(values.email.toLowerCase());
        setError("root", { message: "Please verify your email before logging in." });
        apiFetch("/api/auth/resend-otp", { method: "POST", body: JSON.stringify({ email: values.email }) })
          .then(() => setNotice("A fresh verification code was sent to your email."))
          .catch((sendError: unknown) => setError("root", { message: sendError instanceof Error ? sendError.message : "Could not resend the verification code." }));
        return;
      }
      setError("root", { message: error instanceof Error ? error.message : "Could not sign in." });
    }
  });

  async function verifyEmail() {
    try {
      await apiFetch("/api/auth/verify-otp", { method: "POST", body: JSON.stringify({ email: verificationEmail, otp }) });
      const params = new URLSearchParams(window.location.search);
      const next = params.get("redirect") || params.get("next");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (error) {
      setError("root", { message: error instanceof Error ? error.message : "Could not verify email." });
    }
  }

  async function resendOtp() {
    setNotice("");
    try {
      await apiFetch("/api/auth/resend-otp", { method: "POST", body: JSON.stringify({ email: verificationEmail }) });
      setNotice("A new code was sent to your email.");
    } catch (error) {
      setError("root", { message: error instanceof Error ? error.message : "Could not resend code." });
    }
  }

  return (
    <section className="form-card auth-card">
      <p className="eyebrow">Welcome back</p>
      <h1 className="page-heading">{verificationEmail ? "Verify your email" : "Log in"}</h1>
      {verificationEmail ? <div>
        <p className="muted auth-subtitle">Enter the six-digit code sent to {verificationEmail}.</p>
        <div className="auth-form">
          <div className="auth-field">
            <label htmlFor="otp">Email verification code</label>
            <input id="otp" className="auth-input auth-otp-input" placeholder="Enter 6-digit code" maxLength={6} value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" />
          </div>
        {errors.root && <p className="error-message" role="alert">{errors.root.message}</p>}
        {notice && <p className="muted">{notice}</p>}
        <button className="form-submit" type="button" disabled={otp.length !== 6} onClick={verifyEmail}>Verify email</button>
          <div className="auth-resend-row">
            <button className="auth-link-button" type="button" onClick={resendOtp}>Resend code</button>
          </div>
        </div>
      </div> : <form onSubmit={onSubmit} noValidate>
        <div className="auth-form">
          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input id="email" className="auth-input" type="email" autoComplete="email" {...register("email")} />
            {errors.email && <p className="field-error">{errors.email.message}</p>}
          </div>
          <div className="auth-field">
            <div className="auth-password-label-row">
              <label htmlFor="password">Password</label>
              <Link href="/forgot-password" className="auth-inline-link">Forgot password?</Link>
            </div>
            <input id="password" className="auth-input" type="password" autoComplete="current-password" {...register("password")} />
            {errors.password && <p className="field-error">{errors.password.message}</p>}
          </div>
          {errors.root && <p className="error-message" role="alert">{errors.root.message}</p>}
          <button className="form-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Log in"}</button>
        </div>
      </form>}
      <p className="auth-footer">New to Vyntage? <Link className="text-link" href="/register">Create an account</Link></p>
    </section>
  );
}
