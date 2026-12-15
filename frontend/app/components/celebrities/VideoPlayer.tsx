"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { initials, videoEmbed } from "@/lib/format";

/** Privacy-friendly video poster: loads youtube-nocookie / vimeo only on click. */
export default function VideoPlayer({ url, name }: { url: string; name: string }) {
  const [playing, setPlaying] = useState(false);
  const embed = videoEmbed(url);

  return (
    <div>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-ink">
        {playing && embed ? (
          <iframe
            src={embed.embed}
            title={`Intro video for ${name}`}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : embed ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play intro video for ${name}`}
            className="absolute inset-0 flex items-center justify-center"
          >
            <span
              aria-hidden="true"
              className="avatar-initials absolute inset-0 flex items-center justify-center text-[90px]"
              style={{ backgroundColor: "#000000", color: "rgba(255,255,255,0.09)" }}
            >
              {initials(name)}
            </span>
            <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-white text-ink shadow-lg">
              <Play size={20} fill="currentColor" className="ml-0.5" aria-hidden="true" />
            </span>
          </button>
        ) : (
          <p className="flex h-full items-center justify-center px-6 text-center text-[13px] text-white/50">
            This video link is not supported.
          </p>
        )}
      </div>
      <p className="mt-2 text-[11px] text-muted">Intro video · 2:14</p>
    </div>
  );
}
