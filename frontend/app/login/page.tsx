"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/app/components/AuthShell";
import FormError from "@/app/components/auth/FormError";
import { post, ApiError } from "@/lib/api";

type LoginResponse = {
  ok: boolean;
  needVerification?: boolean;
  email?: string;
  user?: { id: string; name: string; email: string; role: string };
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setLoading(true);
    try {
      const data = await post<LoginResponse>("/auth/login", { email: email.trim(), password, remember });
      if (data.needVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(data.email || email.trim())}`);
        return;
      }
      router.push(data.user?.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      tone="ink"
      headline="Every great career starts with a well-told story."
      intro="Sign in to submit your biography, track its review and manage what the world reads about you."
      footnote="Protected with email verification and secure sessions."
    >
      <div>
        <h2 className="font-serif text-[32px] leading-tight text-ink sm:text-[36px]">Welcome back</h2>
        <p className="mt-2 text-[14px] text-muted">Sign in with your email and password.</p>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          <FormError message={error} />

          <div>
            <label htmlFor="email" className="label">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(error && !email.trim()) || undefined}
            />
          </div>

          <div>
            <div className="mb-[7px] flex items-center justify-between gap-3">
              <label htmlFor="password" className="text-[12px] font-semibold text-ink">Password</label>
              <Link
                href="/forgot-password"
                className="text-[12px] font-semibold text-ember hover:text-ember-hover hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="input"
                style={{ paddingRight: 60 }}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(error && !password) || undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-muted hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-muted">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="h-4 w-4 rounded border-line accent-ember"
            />
            Keep me signed in
          </label>

          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-muted">
          New to CelebBio?{" "}
          <Link href="/signup" className="font-semibold text-ember hover:text-ember-hover hover:underline">
            Create an account
          </Link>
        </p>

        <hr className="divider my-7" />

        <p className="text-center text-[12px] leading-relaxed text-muted">
          Admins sign in here too and are taken to the admin dashboard automatically.
        </p>
      </div>
    </AuthShell>
  );
}
