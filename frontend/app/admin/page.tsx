"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import AdminShell from "@/app/components/AdminShell";
import Portrait from "@/app/components/Portrait";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { ToastView, useToast } from "@/app/components/admin/Toast";

type QueueItem = {
  id: string;
  fullName: string;
  tagline: string;
  submittedAt: string | null;
  category: { name: string } | null;
  submitter: { name: string };
};

type Stats = {
  counts: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    users: number;
    waiting: number;
  };
  queue: QueueItem[];
  byCategory: { name: string; count: number }[];
};

function daysSince(value?: string | null): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  return Math.floor((Date.now() - time) / 86_400_000);
}

function StatTile({ label, value, highlight, note }: {
  label: string;
  value: number;
  highlight?: boolean;
  note?: React.ReactNode;
}) {
  return (
    <div className={`card p-5 sm:p-6 ${highlight ? "border-ember" : ""}`}>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-2 font-serif text-[38px] leading-none sm:text-[42px]">{value}</p>
      <div className="mt-3 min-h-5 text-[12px] font-semibold">{note}</div>
    </div>
  );
}

function StatSkeleton() {
  return (
    <div className="card p-6">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-4 h-9 w-16" />
      <div className="skeleton mt-4 h-3 w-20" />
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [psychCounts, setPsychCounts] = useState<{ total: number; in_progress: number; submitted: number } | null>(null);
  const { toast, dismissToast } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api<Stats>("/admin/stats")
      .then((data) => { if (active) setStats(data); })
      .catch((err: Error) => { if (active) setError(err.message || "Could not load the dashboard."); })
      .finally(() => { if (active) setLoading(false); });
    api<{ counts: { total: number; in_progress: number; submitted: number } }>("/admin/psychometric")
      .then((data) => { if (active) setPsychCounts(data.counts); })
      .catch(() => {});
    return () => { active = false; };
  }, [reloadKey]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  const counts = stats?.counts;
  const queue = stats?.queue ?? [];
  const byCategory = stats?.byCategory ?? [];
  const maxCount = Math.max(1, ...byCategory.map((c) => c.count));
  const pending = counts?.pending ?? 0;
  const waiting = counts?.waiting ?? 0;

  return (
    <>
      <AdminShell
        title="Dashboard"
        subtitle="What needs your attention today"
        actions={
          <>
            <Link href="/admin/categories" className="btn btn-outline btn-sm">Manage categories</Link>
            <Link href="/admin/biographies?status=PENDING" className="btn btn-primary btn-sm">Review pending</Link>
          </>
        }
      >
        {error ? (
          <div className="card card-pad flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl">Could not load the dashboard</h2>
              <p className="mt-1 text-sm text-muted">{error}</p>
            </div>
            <button type="button" onClick={retry} className="btn btn-outline btn-sm">
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <>
            <section aria-label="Overview" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 xl:gap-4">
              {loading || !counts ? (
                Array.from({ length: 5 }, (_, i) => <StatSkeleton key={i} />)
              ) : (
                <>
                  <StatTile label="Total biographies" value={counts.total} />
                  <StatTile
                    label="Pending approval"
                    value={counts.pending}
                    highlight
                    note={waiting > 0 ? (
                      <span className="text-ember">{waiting} waiting 2+ days</span>
                    ) : null}
                  />
                  <StatTile label="Approved" value={counts.approved} />
                  <StatTile label="Rejected" value={counts.rejected} />
                  <StatTile label="Registered users" value={counts.users} />
                </>
              )}
            </section>

            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
              <section className="card overflow-hidden" aria-labelledby="awaiting-heading">
                <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
                  <h2 id="awaiting-heading" className="text-[24px]">Awaiting your review</h2>
                  <Link
                    href="/admin/biographies?status=PENDING"
                    className="shrink-0 text-[13px] font-semibold text-ink underline underline-offset-4 hover:text-ember"
                  >
                    See all {pending}
                  </Link>
                </div>

                {loading ? (
                  <div className="divide-y divide-line">
                    {Array.from({ length: 4 }, (_, i) => (
                      <div key={i} className="flex items-center gap-4 px-5 py-5 sm:px-6">
                        <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <div className="skeleton h-3.5 w-32" />
                          <div className="skeleton h-3 w-52" />
                        </div>
                        <div className="skeleton h-9 w-32 hidden sm:block" />
                      </div>
                    ))}
                  </div>
                ) : queue.length === 0 ? (
                  <div className="px-5 py-12 text-center sm:px-6">
                    <p className="font-serif text-lg">All caught up</p>
                    <p className="mt-1 text-sm text-muted">No biographies are waiting for review right now.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {queue.map((item) => {
                      const days = daysSince(item.submittedAt);
                      const stale = days !== null && days > 2;
                      return (
                        <li key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
                          <Portrait name={item.fullName} src={undefined} className="h-10 w-10 shrink-0 text-sm" />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold leading-snug">{item.fullName}</p>
                            <p className="mt-0.5 truncate text-[13px] text-muted">
                              {item.category?.name || "Uncategorised"} · submitted{" "}
                              <span className={stale ? "font-semibold text-ember" : ""}>
                                {timeAgo(item.submittedAt)}
                              </span>
                            </p>
                          </div>
                          <Link href={`/admin/biographies/${item.id}`} className="btn btn-primary btn-sm shrink-0 self-start sm:self-auto">
                            View biography
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="card overflow-hidden" aria-labelledby="category-heading">
                <div className="border-b border-line px-5 py-5 sm:px-6">
                  <h2 id="category-heading" className="text-[24px]">By category</h2>
                </div>
                {loading ? (
                  <div className="space-y-5 px-5 py-6 sm:px-6">
                    {Array.from({ length: 5 }, (_, i) => (
                      <div key={i} className="space-y-2">
                        <div className="skeleton h-3 w-24" />
                        <div className="skeleton h-2 w-full" />
                      </div>
                    ))}
                  </div>
                ) : byCategory.length === 0 ? (
                  <p className="px-5 py-12 text-center text-sm text-muted sm:px-6">No categories yet.</p>
                ) : (
                  <div className="space-y-5 px-5 py-6 sm:px-6">
                    {byCategory.map((category) => (
                      <div key={category.name}>
                        <div className="mb-2 flex items-baseline justify-between gap-3">
                          <span className="text-[13px] font-medium">{category.name}</span>
                          <span className="text-[13px] text-muted">{category.count}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-sand" role="img" aria-label={`${category.name}: ${category.count} biographies`}>
                          <div className="h-full rounded-full bg-navy" style={{ width: `${Math.round((category.count / maxCount) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="card mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2 className="text-[20px]">Psychometric tests</h2>
                <p className="mt-1 text-[13px] text-muted">
                  {psychCounts
                    ? `${psychCounts.submitted} completed · ${psychCounts.in_progress} in progress · ${psychCounts.total} total attempts`
                    : "Optional Big Five + aptitude assessments submitted by users."}
                </p>
              </div>
              <Link href="/admin/psychometric" className="btn btn-outline btn-sm shrink-0">Review results</Link>
            </section>
          </>
        )}
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}
