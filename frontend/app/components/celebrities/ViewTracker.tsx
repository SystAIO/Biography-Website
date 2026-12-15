"use client";

import { useEffect } from "react";

/** Counts one view per visitor per day. Renders nothing and never blocks the page. */
export default function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    try {
      let key = window.localStorage.getItem("celebbio_visitor_key");
      if (!key) {
        key =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        window.localStorage.setItem("celebbio_visitor_key", key);
      }
      void fetch(`/api/celebrities/${encodeURIComponent(slug)}/view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorKey: key }),
      }).catch(() => {});
    } catch {
      // Storage can be disabled; view counting is best-effort.
    }
  }, [slug]);

  return null;
}
