/** Shared presentation helpers. */

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

/** Stable colour per name for the initials avatar placeholder. */
export function initialsColor(name: string): string {
  const palette = ["#1E2A4A", "#8C2F3B", "#1F5A50", "#7A5A29", "#3E3F91", "#7A3D6E", "#2E6B3F", "#A45520", "#2D6473"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export function formatDate(value?: string | null, withYear = true): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}),
  });
}

export function timeAgo(value?: string | null): string {
  if (!value) return "—";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export function ageFrom(dob?: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age--;
  return age;
}

/** Convert a YouTube/Vimeo URL into a privacy-friendly embed URL. */
export function videoEmbed(url: string): { embed: string; provider: "youtube" | "vimeo" } | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1);
      return id ? { embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, provider: "youtube" } : null;
    }
    if (host.endsWith("youtube.com")) {
      const id = parsed.searchParams.get("v") || parsed.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1];
      return id ? { embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, provider: "youtube" } : null;
    }
    if (host.endsWith("vimeo.com")) {
      const id = parsed.pathname.match(/\/(\d+)/)?.[1];
      return id ? { embed: `https://player.vimeo.com/video/${id}`, provider: "vimeo" } : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function statusLabel(status: string): string {
  return ({
    DRAFT: "Draft", PENDING: "Pending review", APPROVED: "Approved",
    CHANGES_REQUESTED: "Changes requested", REJECTED: "Rejected",
  } as Record<string, string>)[status] || status;
}

export function statusClass(status: string): string {
  return ({
    DRAFT: "badge-draft", PENDING: "badge-pending", APPROVED: "badge-approved",
    CHANGES_REQUESTED: "badge-changes", REJECTED: "badge-rejected",
  } as Record<string, string>)[status] || "badge-draft";
}

export function plural(count: number, singular: string, pluralWord = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}
