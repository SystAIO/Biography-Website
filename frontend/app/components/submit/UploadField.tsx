"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud } from "lucide-react";

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  kind: "profile" | "award" | "publication" | "certificate" | "other";
  accept: string;
  hint?: string;
  error?: string;
  circle?: boolean;
};

/** Drag-and-drop upload with real progress (XHR), preview and inline errors. */
export default function UploadField({
  id, label, value, onChange, kind, accept, hint, error, circle = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => () => xhrRef.current?.abort(), []);

  function startUpload(file: File) {
    setUploadError("");
    setProgress(0);
    setUploading(true);

    const payload = new FormData();
    payload.append("file", file);
    payload.append("kind", kind);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/upload");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      setUploading(false);
      xhrRef.current = null;
      let body: { url?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText) as { url?: string; error?: string };
      } catch {
        body = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.url) {
        onChange(body.url);
        setProgress(100);
      } else {
        setUploadError(body.error || "Upload failed. Please try again.");
      }
    };
    xhr.onerror = () => {
      setUploading(false);
      xhrRef.current = null;
      setUploadError("Upload failed. Please try again.");
    };
    xhr.onabort = () => {
      setUploading(false);
      xhrRef.current = null;
    };
    xhr.send(payload);
  }

  const isImage = /\.(jpe?g|png|webp)(\?|$)/i.test(value);

  return (
    <div>
      <span className="label" id={`${id}-label`}>{label}</span>

      {value ? (
        <div className="flex items-center gap-4 rounded-xl border border-line bg-paper/60 p-3">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt={`${label} preview`}
              className={`${circle ? "h-16 w-16 rounded-full" : "h-14 w-20 rounded-lg"} shrink-0 border border-line object-cover`}
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-sand text-muted">
              <FileText size={22} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{value.split("/").pop() || "Uploaded file"}</p>
            <a href={value} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-ember hover:text-ember-hover">
              View file
            </a>
          </div>
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={() => { onChange(""); if (inputRef.current) inputRef.current.value = ""; }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-muted hover:border-[#e3b6ad] hover:text-[#A3301A]"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) startUpload(file);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
            dragging ? "border-ember bg-[#fff6f2]" : "border-line bg-paper/60"
          }`}
        >
          <UploadCloud size={22} className="text-muted" aria-hidden="true" />
          <button
            type="button"
            aria-label={`Browse files for ${label}`}
            aria-describedby={hint ? `${id}-hint` : `${id}-label`}
            onClick={() => inputRef.current?.click()}
            className="mt-2 text-[13px] font-semibold text-ember underline underline-offset-4 hover:text-ember-hover"
          >
            Click to browse
          </button>
          <p className="mt-1 text-[12px] text-muted">{hint || "Drag a file here or browse."}</p>
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={accept}
            className="hidden"
            aria-label={`Choose a file for ${label}`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) startUpload(file);
              event.target.value = "";
            }}
          />
        </div>
      )}

      {uploading && (
        <div className="mt-2" aria-live="polite">
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            Uploading… {progress}%
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-sand">
            <div className="h-full rounded-full bg-ember transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
      {(uploadError || error) && (
        <p className="field-error" role="alert">{uploadError || error}</p>
      )}
    </div>
  );
}
