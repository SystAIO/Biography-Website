"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import Wordmark from "@/app/components/Wordmark";
import FormError from "@/app/components/auth/FormError";
import { post, ApiError } from "@/lib/api";

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      {message}
    </p>
  );
}

function SuccessNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-[#e3f3ea] px-4 py-3 text-[13px] leading-relaxed text-success">
      <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export default function PasswordResetCards({ initialFocus = "email" }: { initialFocus?: "email" | "code" }) {
  const params = useSearchParams();
  const [email, setEmail] = useState(() => params.get("email") ?? "");
  const [code, setCode] = useState(() => (params.get("code") ?? "").replace(/\D/g, "").slice(0, 6));
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [resetError, setResetError] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [requestFields, setRequestFields] = useState<Record<string, string>>({});
  const [resetFields, setResetFields] = useState<Record<string, string>>({});

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError("");
    setRequestSent(false);
    const errors: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Enter a valid email address.";
    setRequestFields(errors);
    if (Object.keys(errors).length > 0) return;

    setSending(true);
    try {
      await post("/auth/forgot-password", { email: email.trim() });
      setRequestSent(true);
    } catch (err) {
      setRequestError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError("");
    const errors: Record<string, string> = {};
    if (!/^\d{6}$/.test(code)) errors.code = "Enter the 6-digit code.";
    if (!email.trim()) errors.email = "Enter your email address in step 1.";
    if (password.length < 8) errors.password = "Password must be at least 8 characters.";
    if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match.";
    setResetFields(errors);
    if (Object.keys(errors).length > 0) return;

    setResetting(true);
    try {
      await post("/auth/reset-password", {
        email: email.trim(),
        code,
        password,
        confirmPassword,
      });
      setResetDone(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setResetError(err.message);
        if (err.fields) setResetFields(err.fields);
      } else {
        setResetError("Something went wrong. Please try again.");
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-[1080px]">
        <div className="mb-10 flex justify-center">
          <Wordmark />
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
          <section className="card card-pad" aria-labelledby="forgot-heading">
            <p className="eyebrow">Step 1 of 2 · Request code</p>
            <h1 id="forgot-heading" className="mt-3 font-serif text-[27px] leading-tight text-ink">
              Forgot your password?
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Enter the email you registered with. We will send a 6-digit code to reset it.
            </p>

            <form onSubmit={handleRequest} noValidate className="mt-6 space-y-4">
              <FormError message={requestError} />
              {requestSent && <SuccessNote>If that address is registered, a 6-digit reset code is on its way.</SuccessNote>}

              <div>
                <label htmlFor="reset-email" className="label">Email address</label>
                <input
                  id="reset-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoFocus={initialFocus === "email"}
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(requestFields.email) || undefined}
                  aria-describedby={requestFields.email ? "reset-email-error" : undefined}
                />
                <ErrorText id="reset-email-error" message={requestFields.email} />
              </div>

              <button type="submit" disabled={sending} className="btn btn-primary btn-block">
                {sending ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Sending code…
                  </>
                ) : (
                  "Send reset code"
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-[13px]">
              <Link href="/login" className="font-semibold text-ember hover:text-ember-hover hover:underline">
                Back to sign in
              </Link>
            </p>
          </section>

          <section className="card card-pad" aria-labelledby="reset-heading">
            <p className="eyebrow">Step 2 of 2 · Set new password</p>
            <h2 id="reset-heading" className="mt-3 font-serif text-[27px] leading-tight text-ink">
              Choose a new password
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Enter the code from your email, then a new password.
            </p>

            {resetDone ? (
              <div role="status" className="mt-6">
                <SuccessNote>Your password has been reset. Sign in with your new password.</SuccessNote>
                <Link href="/login" className="btn btn-primary btn-block mt-5">
                  Go to sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={handleReset} noValidate className="mt-6 space-y-4">
                <FormError message={resetError} />

                <div>
                  <label htmlFor="reset-code" className="label">6-digit code</label>
                  <input
                    id="reset-code"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus={initialFocus === "code"}
                    className="input"
                    style={{ letterSpacing: "0.4em", textAlign: "center", fontSize: 18 }}
                    maxLength={6}
                    placeholder="000000"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    aria-invalid={Boolean(resetFields.code) || undefined}
                    aria-describedby={resetFields.code ? "reset-code-error" : undefined}
                  />
                  <ErrorText id="reset-code-error" message={resetFields.code} />
                </div>

                <div>
                  <label htmlFor="reset-password" className="label">New password</label>
                  <input
                    id="reset-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    className="input"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={Boolean(resetFields.password) || undefined}
                    aria-describedby={resetFields.password ? "reset-password-error" : undefined}
                  />
                  <ErrorText id="reset-password-error" message={resetFields.password} />
                </div>

                <div>
                  <label htmlFor="reset-confirm" className="label">Confirm new password</label>
                  <input
                    id="reset-confirm"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    className="input"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    aria-invalid={Boolean(resetFields.confirmPassword) || undefined}
                    aria-describedby={resetFields.confirmPassword ? "reset-confirm-error" : undefined}
                  />
                  <ErrorText id="reset-confirm-error" message={resetFields.confirmPassword} />
                  {resetFields.email && <p className="field-error">{resetFields.email}</p>}
                </div>

                <button type="submit" disabled={resetting} className="btn btn-primary btn-block">
                  {resetting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Resetting…
                    </>
                  ) : (
                    "Reset password"
                  )}
                </button>

                <p className="field-hint text-center">
                  After resetting you will be signed out everywhere and asked to sign in again.
                </p>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
