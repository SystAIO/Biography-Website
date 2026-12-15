"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import type { Publication } from "@/lib/types";

/** Publication row with an in-page PDF viewer instead of a new tab. */
export default function PublicationRow({ item }: { item: Publication }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const meta = [item.publisher, item.year ? String(item.year) : "", item.description]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-sand font-serif text-[13px] font-semibold text-ember">
          PDF
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[15px] font-semibold leading-snug">{item.title}</p>
          {meta && <p className="mt-1 text-[12px] leading-relaxed text-muted">{meta}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={() => setOpen(true)} className="btn btn-dark btn-sm" disabled={!item.pdfUrl}>
            Read PDF
          </button>
          {item.pdfUrl && (
            <a href={item.pdfUrl} download target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
              <Download size={14} aria-hidden="true" />
              Download
            </a>
          )}
        </div>
      </div>

      {open && item.pdfUrl && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
              <p className="truncate font-serif text-[15px] font-semibold">{item.title}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close PDF viewer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-sand"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <iframe src={item.pdfUrl} title={item.title} className="min-h-0 w-full flex-1" />
          </div>
        </div>
      )}
    </>
  );
}
