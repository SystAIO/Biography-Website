import { Suspense } from "react";
import PasswordResetCards from "@/app/components/auth/PasswordResetCards";

function LoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-ember" aria-label="Loading" />
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <PasswordResetCards initialFocus="email" />
    </Suspense>
  );
}
