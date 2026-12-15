"use client";

import { useEffect, useState } from "react";
import { Download, FileText, X } from "lucide-react";
import type { Certificate } from "@/lib/types";

function isImage(url: string): boolean {
  return !/\.pdf(\?|$)/i.test(url);
}

export default function CertificateGrid({ items }: { items: Certificate[] }) {
  const [selected, setSelected] = useState<Certificate | null>(null);

  useEffect(() => {
    if (!selected) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [selected]);

  return (
    <>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {items.map((certificate, index) => {
          const image = isImage(certificate.fileUrl);
          return (
            <button
              key={certificate.id || `${certificate.title}-${index}`}
              type="button"
              onClick={() => setSelected(certificate)}
              className="card group overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-40 items-center justify-center overflow-hidden bg-sand">
                {image && certificate.fileUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={certificate.fileUrl}
                    alt={certificate.title}
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <span className="flex flex-col items-center gap-2 text-muted">
                    <FileText size={22} aria-hidden="true" />
                    <span className="text-[12px]">PDF certificate</span>
                  </span>
                )}
              </div>
              <div className="p-4">
                <p className="font-serif text-[15px] font-semibold group-hover:text-ember">{certificate.title}</p>
                <p className="mt-1 text-[12px] text-muted">
                  {[certificate.issuer, certificate.year ? String(certificate.year) : ""].filter(Boolean).join(" · ")}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          onClick={() => setSelected(null)}
        >
          <div
            className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
              <p className="truncate font-serif text-[15px] font-semibold">{selected.title}</p>
              <div className="flex shrink-0 items-center gap-2">
                {selected.fileUrl && (
                  <a
                    href={selected.fileUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Download size={14} aria-hidden="true" />
                    Download
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close certificate viewer"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-sand"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 bg-sand/40">
              {isImage(selected.fileUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={selected.fileUrl} alt={selected.title} className="h-full w-full object-contain p-4" />
              ) : (
                <iframe src={selected.fileUrl} title={selected.title} className="h-full w-full" />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
