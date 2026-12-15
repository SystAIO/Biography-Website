"use client";

import { useEffect, useRef } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from "react";

const LENGTH = 6;

type Props = {
  /** Six entries, each either "" or a single digit. */
  digits: string[];
  onChange: (digits: string[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  label?: string;
  idPrefix?: string;
};

export default function OtpInput({
  digits,
  onChange,
  disabled = false,
  invalid = false,
  autoFocus = false,
  label = "Digit",
  idPrefix = "otp",
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const values = Array.from({ length: LENGTH }, (_, i) => (digits[i] ?? "").replace(/\D/g, "").slice(0, 1));

  function focusBox(index: number) {
    const el = refs.current[Math.max(0, Math.min(LENGTH - 1, index))];
    el?.focus();
    el?.select();
  }

  function commit(next: string[]) {
    onChange(Array.from({ length: LENGTH }, (_, i) => next[i] ?? ""));
  }

  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value.replace(/\D/g, "");
    const next = values.slice();
    if (raw.length > 1) {
      for (let i = 0; i < raw.length && index + i < LENGTH; i++) next[index + i] = raw[i];
      commit(next);
      focusBox(index + raw.length);
      return;
    }
    next[index] = raw;
    commit(next);
    if (raw && index < LENGTH - 1) focusBox(index + 1);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const next = values.slice();
      if (next[index]) {
        next[index] = "";
        commit(next);
      } else if (index > 0) {
        next[index - 1] = "";
        commit(next);
        focusBox(index - 1);
      }
    } else if (event.key === "Delete") {
      event.preventDefault();
      const next = values.slice();
      next[index] = "";
      commit(next);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    } else if (event.key.length === 1 && !/\d/.test(event.key) && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!pasted) return;
    commit(pasted.split(""));
    focusBox(Math.min(pasted.length, LENGTH - 1));
  }

  return (
    <div className="flex gap-2 sm:gap-3" role="group" aria-label="Six digit code">
      {values.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          value={digit}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`${label} ${index + 1} of ${LENGTH}`}
          aria-invalid={invalid || undefined}
          maxLength={1}
          className={`h-14 min-w-0 flex-1 rounded-[11px] border bg-white text-center font-mono text-[22px] font-semibold text-ink transition-colors focus:outline-none focus:border-ember focus:ring-[3px] focus:ring-ember/15 disabled:opacity-60 ${invalid ? "border-[#a3301a]" : "border-line"}`}
        />
      ))}
    </div>
  );
}
