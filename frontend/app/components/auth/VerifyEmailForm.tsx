"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Mail } from "lucide-react";
import Wordmark from "@/app/components/Wordmark";
import FormError from "@/app/components/auth/FormError";
import OtpInput from "@/app/components/auth/OtpInput";
import { api, post, ApiError } from "@/lib/api";

type MeResponse = { user: { email: string; role: string } | null };
type VerifyResponse = { ok: boolean; user?: { role: string } };

const RESEND_SECONDS = 42;
const blankCode = () => Array.from({ length: 6 }, () => "");

export default function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState(() => params.get("email") ?? "");
  const [digits, setDigits] = useState<string[]>(blankCode);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (email) return;
    api<MeResponse>("/auth/me")
      .then((data) => {
        if (data?.user?.email) setEmail(data.user.email);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const code = digits.join("");
    if (!email.trim()) {
      setError("We could not find an email to verify. Please start again from the sign up page.");
      return;
    }
    if (code.length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setLoading(true);
    try {
      const data = await post<VerifyResponse>("/auth/verify-email", { email: email.trim(), code });
      router.push(data.user?.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), purpose: "VERIFY_EMAIL" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 429 && typeof data.retryAfter === "number") {
          setCountdown(data.retryAfter);
          setError("Please wait before requesting another code.");
        } else {
          setError(data.error || "Could not resend the code. Please try again.");
        }
        return;
      }
      setCountdown(RESEND_SECONDS);
      setNotice("A new code is on its way.");
    } catch {
      setError("Could not resend the code. Please try again.");
    } finally {
      setResending(false);
    }
  }

  const timer = `${String(Math.floor(countdown / 60)).padStart(2, "0")}:${String(countdown % 60).padStart(2, "0")}`;

  return (
    <main className="flex min-h-screen flex-col items-center bg-paper px-4 py-12 sm:py-16">
      <div className="mb-8">
        <Wordmark />
      </div>

      <div className="card card-pad w-full max-w-[520px]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-sand">
          <Mail size={24} className="text-ember" aria-hidden="true" />
        </div>

        <h1 className="text-center font-serif text-[28px] leading-tight text-ink sm:text-[30px]">Check your email</h1>
        <p className="mt-2 text-center text-[14px] leading-relaxed text-muted">
          We sent a 6-digit code to <span className="font-semibold text-ink">{email || "your email address"}</span>. It
          expires in 10 minutes.
        </p>

        {notice && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 rounded-xl bg-[#e3f3ea] px-4 py-3 text-[13px] text-success"
          >
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-7">
          <div className="mb-5">
            <FormError message={error} />
          </div>
          <OtpInput
            digits={digits}
            onChange={setDigits}
            disabled={loading}
            invalid={Boolean(error && digits.join("").length !== 6)}
            autoFocus
            label="Code digit"
            idPrefix="verify-code"
          />
          <button type="submit" disabled={loading} className="btn btn-primary btn-block mt-6">
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Verifying…
              </>
            ) : (
              "Verify and continue"
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-muted">
          Did not get it?{" "}
          {countdown > 0 ? (
            <span>
              Resend code in <span className="font-semibold tabular-nums text-ink">{timer}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="font-semibold text-ember hover:text-ember-hover hover:underline disabled:opacity-50"
            >
              {resending ? "Sending…" : "Resend code"}
            </button>
          )}
        </p>

        <p className="mt-3 text-center text-[13px]">
          <Link href="/signup" className="font-semibold text-ember hover:text-ember-hover hover:underline">
            Use a different email
          </Link>
        </p>

        <p className="mt-7 border-t border-line pt-5 text-center text-[12px] leading-relaxed text-muted">
          Codes are single-use, expire after 10 minutes and are limited to 5 attempts.
        </p>
      </div>
    </main>
  );
}
