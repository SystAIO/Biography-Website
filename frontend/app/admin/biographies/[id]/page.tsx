"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";
import AdminShell from "@/app/components/AdminShell";
import StatusBadge from "@/app/components/StatusBadge";
import { api, post } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Biography } from "@/lib/types";
import { ToastView, useToast } from "@/app/components/admin/Toast";

type Decision = "APPROVE" | "CHANGES" | "REJECT";

const CHECKS = ["Facts look accurate", "Images and PDF are appropriate", "Category is correct"];

function joinParts(parts: (string | number | null | undefined)[]): string {
  return parts.filter((p) => p !== null && p !== undefined && p !== "").join(", ");
}

function yearLabel(start: number | null, end: number | null, present?: boolean): string {
  if (start && end) return `${start}–${end}`;
  if (start && (present || !end)) return `${start}–present`;
  if (end) return `up to ${end}`;
  return "";
}

function withYears(value: string, years: string): string {
  return years ? `${value} (${years})` : value;
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card overflow-hidden" aria-labelledby={`card-${title.replace(/\s+/g, "-").toLowerCase()}`}>
      <h2 id={`card-${title.replace(/\s+/g, "-").toLowerCase()}`} className="border-b border-line px-5 py-4 text-[22px] sm:px-6">
        {title}
      </h2>
      <div className="px-5 py-1 sm:px-6">{children}</div>
    </section>
  );
}

function DataRow({ label, children, last = false }: { label: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4 ${last ? "" : "border-b border-line"}`}>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[13px] font-medium leading-relaxed">{children}</dd>
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
      <div className="space-y-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card p-6">
            <div className="skeleton h-5 w-40" />
            <div className="mt-5 space-y-3">
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-11/12" />
              <div className="skeleton h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-6">
        <div className="card p-6"><div className="skeleton h-5 w-24" /><div className="skeleton mt-5 h-40 w-full" /></div>
        <div className="card p-6"><div className="skeleton h-5 w-24" /><div className="skeleton mt-5 h-16 w-full" /></div>
      </div>
    </div>
  );
}

export default function AdminReviewPage() {
  const router = useRouter();
  const rawId = useParams().id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId || "";

  const [bio, setBio] = useState<Biography | null>(null);
  const [joined, setJoined] = useState<string>("");
  const [verified, setVerified] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false]);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [busy, setBusy] = useState<Decision | null>(null);
  const { toast, showToast, dismissToast } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api<{ biography: Biography }>(`/admin/biographies/${id}`),
      api<{ users: { email: string; emailVerified: boolean; createdAt: string }[] }>("/admin/users").catch(() => ({ users: [] })),
    ])
      .then(([detail, users]) => {
        if (!active) return;
        setBio(detail.biography);
        const match = users.users.find((u) => u.email?.toLowerCase() === detail.biography?.submitter?.email?.toLowerCase());
        setJoined(match?.createdAt || "");
        setVerified(match ? match.emailVerified : null);
      })
      .catch((err: Error) => { if (active) setError(err.message || "Could not load this biography."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reloadKey]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  async function decide(decision: Decision) {
    if (decision !== "APPROVE" && !note.trim()) {
      setNoteError("Add a note for the submitter before continuing.");
      return;
    }
    setNoteError("");
    setBusy(decision);
    try {
      await post(`/admin/biographies/${id}/decision`, { decision, note: note.trim() });
      showToast(
        decision === "APPROVE"
          ? "Biography approved and published."
          : decision === "CHANGES"
            ? "Changes requested from the submitter."
            : "Biography rejected.",
        "success"
      );
      router.push("/admin");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not record the decision.", "error");
      setBusy(null);
    }
  }

  const career: { label: string; value: string; href?: string }[] = [];
  if (bio) {
    for (const item of bio.education || []) {
      const base = joinParts([item.degree, item.institution]);
      if (base) career.push({ label: "Education", value: withYears(base, yearLabel(item.startYear ?? null, item.endYear ?? null)) });
    }
    for (const item of bio.experiences || []) {
      const base = joinParts([item.role, item.organisation]);
      if (base) career.push({ label: "Experience", value: withYears(base, yearLabel(item.startYear ?? null, item.endYear ?? null, item.present)) });
    }
    for (const item of bio.internships || []) {
      const base = joinParts([item.role, item.organisation]);
      if (base) career.push({ label: "Internship", value: withYears(base, yearLabel(item.startYear ?? null, item.endYear ?? null, item.present)) });
    }
    for (const item of bio.awards || []) {
      const parts = [item.title, item.year ? String(item.year) : null, item.imageUrl ? "Image attached" : null].filter(Boolean);
      if (parts.length) career.push({ label: "Award", value: parts.join(", ") });
    }
    for (const item of bio.publications || []) {
      const parts = [item.title, item.publisher, item.year ? String(item.year) : null, item.pdfUrl ? "PDF attached" : null].filter(Boolean);
      if (parts.length) career.push({ label: "Publication", value: parts.join(", ") });
    }
    for (const item of bio.certificates || []) {
      const parts = [item.title, item.issuer, item.year ? String(item.year) : null, item.fileUrl ? "File attached" : null].filter(Boolean);
      if (parts.length) career.push({ label: "Certificate", value: parts.join(", ") });
    }
    const skills = (bio.skills || []).map((s) => s.name).filter(Boolean);
    if (skills.length) career.push({ label: "Skills", value: skills.join(", ") });
  }

  const bornParts = bio
    ? [bio.dateOfBirth ? formatDate(bio.dateOfBirth) : "", bio.birthplace].filter(Boolean)
    : [];
  const shortBioLength = bio?.shortBio?.length || 0;
  const privateParts = bio
    ? [bio.contactEmail, bio.contactPhone, bio.references].filter((v) => Boolean(v && v.trim()))
    : [];
  const socialCount = bio?.socialLinks?.length || 0;

  return (
    <>
      <AdminShell
        title={bio?.fullName || "Review biography"}
        subtitle={bio
          ? `Submitted by ${bio.submitter?.email || "unknown"} · ${bio.category?.name || "Uncategorised"} · ${formatDate(bio.submittedAt)}`
          : "Loading submission"}
        actions={bio ? (
          <a
            href={`/celebrities/${bio.slug}?preview=1`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
          >
            Preview public page <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : null}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link href="/admin" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-ink">
            <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
          </Link>
          {bio && <StatusBadge status={bio.status} />}
        </div>

        {loading ? (
          <ReviewSkeleton />
        ) : error || !bio ? (
          <div className="card card-pad">
            <h2 className="text-xl">{error ? "Could not load this biography" : "Biography not found"}</h2>
            <p className="mt-1 text-sm text-muted">{error || "It may have been removed or the link is incorrect."}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/admin" className="btn btn-outline btn-sm">Back to dashboard</Link>
              {error && <button type="button" onClick={retry} className="btn btn-primary btn-sm"><RefreshCw size={15} aria-hidden="true" /> Try again</button>}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
            <div className="space-y-6">
              <InfoCard title="Basic information">
                <dl>
                  <DataRow label="Full name">{bio.fullName || "—"}</DataRow>
                  <DataRow label="Tagline">{bio.tagline || "—"}</DataRow>
                  <DataRow label="Born">{bornParts.length ? bornParts.join(" · ") : "—"}</DataRow>
                  <DataRow label={`Short bio (${shortBioLength} / 150)`} last>
                    {bio.shortBio || "—"}
                  </DataRow>
                </dl>
              </InfoCard>

              <InfoCard title="Story">
                {bio.earlyLife || bio.lifeStory ? (
                  <div className="space-y-4 py-4">
                    {bio.earlyLife && <p className="whitespace-pre-line text-[13px] leading-relaxed">{bio.earlyLife}</p>}
                    {bio.lifeStory && (
                      <div>
                        {bio.earlyLife && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Life story</p>}
                        <p className="whitespace-pre-line text-[13px] leading-relaxed">{bio.lifeStory}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="py-5 text-[13px] text-muted">No story was provided.</p>
                )}
              </InfoCard>

              <InfoCard title="Career and honours">
                {career.length ? (
                  <dl>
                    {career.map((row, i) => (
                      <DataRow key={`${row.label}-${i}`} label={row.label} last={i === career.length - 1}>
                        {row.href ? (
                          <a href={row.href} target="_blank" rel="noopener noreferrer" className="text-ember underline underline-offset-2">{row.value}</a>
                        ) : row.value}
                      </DataRow>
                    ))}
                  </dl>
                ) : (
                  <p className="py-5 text-[13px] text-muted">No career details were provided.</p>
                )}
              </InfoCard>

              <InfoCard title="Media">
                <div className="flex flex-wrap gap-2 py-4">
                  {bio.profilePhoto && (
                    <a
                      href={bio.profilePhoto}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-sand px-3 py-2 text-[12px] font-semibold transition hover:bg-line"
                    >
                      Profile photo
                    </a>
                  )}
                  {bio.introVideo && (
                    <a
                      href={bio.introVideo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-sand px-3 py-2 text-[12px] font-semibold transition hover:bg-line"
                    >
                      Intro video link
                    </a>
                  )}
                  {socialCount > 0 && (
                    <span className="rounded-lg bg-sand px-3 py-2 text-[12px] font-semibold">
                      {socialCount} social {socialCount === 1 ? "link" : "links"}
                    </span>
                  )}
                  {!bio.profilePhoto && !bio.introVideo && socialCount === 0 && (
                    <p className="text-[13px] text-muted">No media was attached.</p>
                  )}
                </div>
              </InfoCard>
            </div>

            <div className="space-y-6">
              <section className="card card-pad" aria-labelledby="decision-heading">
                <h2 id="decision-heading" className="text-[22px]">Decision</h2>
                <fieldset className="mt-4">
                  <legend className="sr-only">Review checklist</legend>
                  {CHECKS.map((label, i) => (
                    <label key={label} className="flex cursor-pointer items-start gap-3 py-2 text-[13px]">
                      <input
                        type="checkbox"
                        checked={checklist[i]}
                        onChange={() => setChecklist((prev) => prev.map((v, idx) => idx === i ? !v : v))}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-ember"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>

                <div className="mt-3">
                  <label htmlFor="admin-note" className="label">Note to the submitter</label>
                  <textarea
                    id="admin-note"
                    value={note}
                    onChange={(e) => { setNote(e.target.value); if (noteError) setNoteError(""); }}
                    placeholder="Required when rejecting or requesting changes"
                    aria-invalid={Boolean(noteError)}
                    aria-describedby={noteError ? "admin-note-error" : undefined}
                    className="textarea min-h-28"
                  />
                  {noteError && <p id="admin-note-error" className="field-error">{noteError}</p>}
                </div>

                <div className="mt-4 space-y-2.5">
                  <button type="button" onClick={() => decide("APPROVE")} disabled={busy !== null} className="btn btn-success btn-block">
                    {busy === "APPROVE" ? "Publishing…" : "Approve and publish"}
                  </button>
                  <button type="button" onClick={() => decide("CHANGES")} disabled={busy !== null} className="btn btn-outline btn-block">
                    {busy === "CHANGES" ? "Sending…" : "Request changes"}
                  </button>
                  <button type="button" onClick={() => decide("REJECT")} disabled={busy !== null} className="btn btn-danger btn-block">
                    {busy === "REJECT" ? "Rejecting…" : "Reject"}
                  </button>
                </div>
              </section>

              <section className="card card-pad" aria-labelledby="submitter-heading">
                <h2 id="submitter-heading" className="text-[22px]">Submitter</h2>
                <p className="mt-4 text-[14px] font-semibold">{bio.submitter?.name || "—"}</p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  {bio.submitter?.email || "—"} · {verified === null ? "verification unknown" : verified ? "email verified" : "email not verified"}
                  {joined ? ` · joined ${formatDate(joined)}` : ""}
                </p>
              </section>

              <InfoCard title="Private contact">
                {privateParts.length ? (
                  <dl>
                    {bio.contactEmail && <DataRow label="Contact email">{bio.contactEmail}</DataRow>}
                    {bio.contactPhone && <DataRow label="Contact phone">{bio.contactPhone}</DataRow>}
                    {bio.references && <DataRow label="References" last>{bio.references}</DataRow>}
                  </dl>
                ) : (
                  <p className="py-5 text-[13px] text-muted">No private contact details were provided.</p>
                )}
              </InfoCard>

              {bio.adminNote && (
                <InfoCard title="Previous note">
                  <p className="whitespace-pre-line py-4 text-[13px] leading-relaxed">{bio.adminNote}</p>
                </InfoCard>
              )}
            </div>
          </div>
        )}
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}
