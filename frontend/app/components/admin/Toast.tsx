"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export type ToastMessage = { id: number; message: string; kind: "success" | "error" };

/** Small shared toast state for the admin pages. */
export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((message: string, kind: "success" | "error" = "success") => {
    setToast({ id: Date.now() + Math.random(), message, kind });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  return { toast, showToast, dismissToast };
}

export function ToastView({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div className="toast flex max-w-[calc(100vw-48px)] items-center gap-3" role="status" aria-live="polite">
      {toast.kind === "success" ? (
        <CheckCircle2 size={18} className="shrink-0 text-[#79d7a6]" aria-hidden="true" />
      ) : (
        <AlertCircle size={18} className="shrink-0 text-[#ff9e86]" aria-hidden="true" />
      )}
      <span className="flex-1 leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="shrink-0 rounded p-0.5 text-white/60 transition hover:text-white"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
