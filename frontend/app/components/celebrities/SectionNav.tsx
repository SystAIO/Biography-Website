"use client";

import { useEffect, useState } from "react";

export type NavSection = { id: string; label: string };

/** Sticky section list that highlights the section currently in view. */
export default function SectionNav({ sections }: { sections: NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id || "");

  useEffect(() => {
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [sections]);

  return (
    <div className="card p-2">
      <nav aria-label="On this page" className="flex flex-col gap-0.5">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            onClick={() => setActive(section.id)}
            aria-current={active === section.id ? "true" : undefined}
            className={`rounded-lg px-3 py-2 text-[13px] transition ${
              active === section.id ? "bg-sand font-semibold text-ink" : "text-muted hover:bg-sand/60 hover:text-ink"
            }`}
          >
            {section.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
