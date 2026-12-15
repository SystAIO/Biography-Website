"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/app/components/AuthShell";
import FormError from "@/app/components/auth/FormError";
import { post, ApiError } from "@/lib/api";

const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"];

function passwordStrength(password: string) {
  if (!password) return { score: 0, label: "" };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/\d/.test(password) && /[A-Za-z]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const bounded = Math.min(4, Math.max(1, score));
  return { score: bounded, label: STRENGTH_LABELS[bounded] };
}

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      {message}
    </p>
  );
}

type SignupResponse = { ok: boolean; email: string; created: boolean };

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const strength = passwordStrength(password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Enter a valid email address.";
    if (password.length < 8) errors.password = "Password must be at least 8 characters.";
    if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match.";
    if (!terms) errors.terms = "You must accept the terms.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const data = await post<SignupResponse>("/auth/signup", {
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        terms: true,
      });
      router.push(`/verify-email?email=${encodeURIComponent(data.email || email.trim())}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      tone="navy"
      headline="Your story, published properly."
      intro="Join CelebBio to build your profile and submit your story for editorial review."
      steps={[
        "Verify your email with a six-digit code.",
        "Submit your biography with photos, awards and PDFs.",
        "Get notified when an admin approves it.",
      ]}
      footnote="Free to join. No public page is created until an admin approves your biography."
    >
      <div>
        <h2 className="font-serif text-[32px] leading-tight text-ink sm:text-[36px]">Create your account</h2>
        <p className="mt-2 text-[14px] text-muted">We will email you a code to confirm your address.</p>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4" aria-label="Create your account">
          <FormError message={error} />

          <div>
            <label htmlFor="signup-name" className="label">Full name</label>
            <input
              id="signup-name"
              name="name"
              type="text"
              autoComplete="name"
              className="input"
              placeholder="As it should appear on your biography"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(fieldErrors.name) || undefined}
              aria-describedby={fieldErrors.name ? "signup-name-error" : undefined}
            />
            <ErrorText id="signup-name-error" message={fieldErrors.name} />
          </div>

          <div>
            <label htmlFor="signup-email" className="label">Email address</label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
            />
            <ErrorText id="signup-email-error" message={fieldErrors.email} />
          </div>

          <div>
            <label htmlFor="signup-password" className="label">Password</label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              aria-describedby={fieldErrors.password ? "signup-password-error" : undefined}
            />
            <div className="mt-2 flex items-center gap-1.5" aria-label={`Password strength: ${strength.label || "not set"}`}>
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${n <= strength.score ? "bg-success" : "bg-line"}`}
                />
              ))}
              {strength.label && (
                <span className="ml-2 w-12 shrink-0 text-right text-[11px] font-semibold text-muted">{strength.label}</span>
              )}
            </div>
            <ErrorText id="signup-password-error" message={fieldErrors.password} />
            <p className="field-hint">Strong. Use 8+ characters with a number.</p>
          </div>

          <div>
            <label htmlFor="signup-confirm" className="label">Confirm password</label>
            <input
              id="signup-confirm"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="input"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword) || undefined}
              aria-describedby={fieldErrors.confirmPassword ? "signup-confirm-error" : undefined}
            />
            <ErrorText id="signup-confirm-error" message={fieldErrors.confirmPassword} />
          </div>

          <div>
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-muted">
              <input
                type="checkbox"
                checked={terms}
                onChange={(event) => setTerms(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-ember"
                aria-invalid={Boolean(fieldErrors.terms) || undefined}
              />
              <span>
                I agree to the <span className="font-semibold text-ember">Terms</span> and{" "}
                <span className="font-semibold text-ember">Privacy Policy</span>.
              </span>
            </label>
            <ErrorText id="signup-terms-error" message={fieldErrors.terms} />
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Creating account…
              </>
            ) : (
              "Create account and send code"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-muted">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-ember hover:text-ember-hover hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
