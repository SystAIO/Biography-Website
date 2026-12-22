"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/app/components/AdminShell";
import { ToastView, useToast } from "@/app/components/admin/Toast";
import { api, post } from "@/lib/api";
import { formatDate } from "@/lib/format";

type AttemptRow = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: "in_progress" | "submitted";
  consentAt: string | null;
  aptitudeStartedAt: string | null;
  aptitudeExpiresAt: string | null;
  submittedAt: string | null;
  personalityAnswered: number;
  aptitudeAnswered: number;
  updatedAt: string;
};

type TraitScore = { sum: number; percent: number; label: string };
type Result = {
  personality_scores: Record<string, TraitScore> | null;
  personality_complete: boolean;
  aptitude_scores: { sections: Record<string, { correct: number; total: number; percent: number }>; total: { correct: number; total: number }; expired: boolean } | null;
};

const TRAIT_LABELS: Record<string, string> = {
  extraversion: "Extraversion",
  agreeableness: "Agreeableness",
  conscientiousness: "Conscientiousness",
  emotional_stability: "Emotional Stability",
  intellect: "Intellect / Imagination",
};

export default function AdminPsychometricPage() {
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [counts, setCounts] = useState({ total: 0, in_progress: 0, submitted: 0 });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ attempt: AttemptRow; result: Result | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast, showToast, dismissToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ attempts: AttemptRow[]; counts: { total: number; in_progress: number; submitted: number } }>("/admin/psychometric");
      setAttempts(data.attempts || []);
      setCounts(data.counts || { total: 0, in_progress: 0, submitted: 0 });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load attempts.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void load(); }, [load]);

  async function openResult(row: AttemptRow) {
    setBusy(true);
    try {
      const data = await api<{ result: Result | null }>(`/psychometric/result?userId=${encodeURIComponent(row.userId)}`);
      setSelected({ attempt: row, result: data.result });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load result.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function resetAttempt(row: AttemptRow) {
    if (!window.confirm(`Reset the psychometric attempt for ${row.userName}? They will be able to start again.`)) return;
    try {
      await post(`/admin/psychometric/${row.id}/reset`);
      setSelected(null);
      showToast("Attempt reset.");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reset attempt.", "error");
    }
  }

  return (
    <>
      <AdminShell
        title="Psychometric tests"
        subtitle="Optional Big Five and aptitude assessments · private to the test taker and admin"
        actions={<Link href="/admin/psychometric/questions" className="btn btn-outline btn-sm">Manage questions</Link>}
      >
        <div className="mb-6 grid grid-cols-3 gap-3">
          {[
            ["Total attempts", counts.total],
            ["Completed", counts.submitted],
            ["In progress", counts.in_progress],
          ].map(([label, value]) => (
            <div key={String(label)} className="card p-4 sm:p-5">
              <p className="text-[12px] text-muted">{label}</p>
              <p className="mt-1 font-serif text-[30px] leading-none">{value}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
          <section className="card overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-sand/60 text-[11px] uppercase tracking-wide text-muted">
                    <th className="px-5 py-4 font-semibold">User</th>
                    <th className="px-4 py-4 font-semibold">Status</th>
                    <th className="px-4 py-4 font-semibold">Answers</th>
                    <th className="px-4 py-4 font-semibold">Submitted</th>
                    <th className="px-4 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loading ? (
                    Array.from({ length: 4 }, (_, i) => (
                      <tr key={i}><td colSpan={5} className="px-5 py-4"><div className="skeleton h-5 w-full" /></td></tr>
                    ))
                  ) : attempts.length === 0 ? (
                    <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">No psychometric attempts yet.</td></tr>
                  ) : (
                    attempts.map((row) => (
                      <tr key={row.id} className="hover:bg-paper/60">
                        <td className="px-5 py-4">
                          <p className="font-semibold">{row.userName}</p>
                          <p className="text-[12px] text-muted">{row.userEmail}</p>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`badge ${row.status === "submitted" ? "badge-approved" : "badge-pending"}`}>
                            {row.status === "submitted" ? "Completed" : "In progress"}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-muted">{row.personalityAnswered}/50 · {row.aptitudeAnswered}/30</td>
                        <td className="px-4 py-4 text-muted">{row.submittedAt ? formatDate(row.submittedAt) : "—"}</td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-3">
                            <button type="button" className="font-semibold underline underline-offset-2 hover:text-ember" onClick={() => void openResult(row)}>
                              View result
                            </button>
                            <button type="button" className="font-semibold text-[#A3301A] underline underline-offset-2" onClick={() => void resetAttempt(row)}>
                              Reset
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card card-pad self-start">
            {!selected ? (
              <p className="text-[13px] text-muted">Select “View result” to inspect a test taker's scores.</p>
            ) : (
              <div>
                <h2 className="text-[20px]">{selected.attempt.userName}</h2>
                <p className="mt-1 text-[12px] text-muted">{selected.attempt.userEmail}</p>
                {!selected.result ? (
                  <p className="mt-5 text-[13px] text-muted">No result recorded yet (attempt in progress).</p>
                ) : (
                  <div className="mt-5 space-y-6">
                    {selected.result.personality_scores && (
                      <div>
                        <h3 className="text-[14px] font-semibold uppercase tracking-wide text-muted">Big Five</h3>
                        <div className="mt-3 space-y-3">
                          {Object.entries(selected.result.personality_scores).map(([trait, score]) => (
                            <div key={trait}>
                              <div className="flex justify-between text-[12px]">
                                <span>{TRAIT_LABELS[trait] || trait}</span>
                                <span className="text-muted">{score.sum}/50 · {Math.round(score.percent)}% · {score.label}</span>
                              </div>
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                                <div className="h-full rounded-full bg-navy" style={{ width: `${score.percent}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {selected.result.aptitude_scores && (
                      <div>
                        <h3 className="text-[14px] font-semibold uppercase tracking-wide text-muted">Aptitude</h3>
                        <p className="mt-2 text-[14px] font-semibold">
                          Total {selected.result.aptitude_scores.total.correct} / {selected.result.aptitude_scores.total.total}
                        </p>
                        <div className="mt-2 space-y-1 text-[12px] text-muted">
                          {Object.entries(selected.result.aptitude_scores.sections).map(([section, s]) => (
                            <p key={section}>{section}: {s.correct} / {s.total}</p>
                          ))}
                          {selected.result.aptitude_scores.expired && <p className="text-ember">Auto-submitted after timer expiry.</p>}
                        </div>
                      </div>
                    )}
                    <p className="border-t border-line pt-3 text-[11px] text-muted">
                      Indicative scores only — not a clinical diagnosis or percentile. Do not share outside the review context.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}
