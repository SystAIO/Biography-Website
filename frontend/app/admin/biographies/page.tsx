"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import AdminShell from "@/app/components/AdminShell";
import Portrait from "@/app/components/Portrait";
import StatusBadge from "@/app/components/StatusBadge";
import { api } from "@/lib/api";
import { formatDate, timeAgo } from "@/lib/format";
import { ToastView, useToast } from "@/app/components/admin/Toast";

type BioItem = {
  id: string;
  slug: string;
  fullName: string;
  tagline: string;
  status: string;
  submittedAt: string | null;
  updatedAt: string | null;
  category: { name: string } | null;
  submitter: { name: string; email: string };
};

type ListResponse = { items: BioItem[]; total: number; pages: number; page: number };

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "CHANGES_REQUESTED", label: "Changes requested" },
  { value: "REJECTED", label: "Rejected" },
  { value: "DRAFT", label: "Draft" },
];

const PER_PAGE = 20;

function paginationPages(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const nums = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-40" />
            <div className="skeleton h-3 w-56" />
          </div>
          <div className="skeleton hidden h-3 w-20 md:block" />
          <div className="skeleton hidden h-5 w-24 md:block" />
        </div>
      ))}
    </div>
  );
}

function BiographiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramString = searchParams.toString();
  const status = searchParams.get("status") || "";
  const q = searchParams.get("q") || "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const [search, setSearch] = useState(q);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const { toast, dismissToast } = useToast();

  useEffect(() => { setSearch(q); }, [q]);

  const updateUrl = useCallback((next: { status?: string; q?: string; page?: number | null }) => {
    const params = new URLSearchParams(paramString);
    if (next.status !== undefined) {
      if (next.status) params.set("status", next.status); else params.delete("status");
    }
    if (next.q !== undefined) {
      if (next.q) params.set("q", next.q); else params.delete("q");
    }
    if (next.page !== undefined) {
      if (next.page && next.page > 1) params.set("page", String(next.page)); else params.delete("page");
    }
    const query = params.toString();
    router.replace(`/admin/biographies${query ? `?${query}` : ""}`, { scroll: false });
  }, [paramString, router]);

  useEffect(() => {
    if (search === q) return;
    const timer = window.setTimeout(() => updateUrl({ q: search, page: null }), 300);
    return () => window.clearTimeout(timer);
  }, [search, q, updateUrl]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ status, q, page: String(page) });
    api<ListResponse>(`/admin/biographies?${query.toString()}`)
      .then((res) => { if (active) setData(res); })
      .catch((err: Error) => { if (active) setError(err.message || "Could not load biographies."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status, q, page, reloadKey]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = data?.pages ?? 0;
  const start = total === 0 ? 0 : (Math.min(page, pages) - 1) * PER_PAGE + 1;
  const end = Math.min(Math.min(page, pages) * PER_PAGE, total);

  return (
    <>
      <AdminShell title="Biographies" subtitle="Review, approve and manage every submitted story">
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="relative w-full sm:max-w-sm">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <label htmlFor="admin-bio-search" className="sr-only">Search biographies</label>
              <input
                id="admin-bio-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, tagline or email"
                className="input pl-10"
              />
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="admin-bio-status" className="sr-only">Filter by status</label>
              <select
                id="admin-bio-status"
                value={status}
                onChange={(e) => updateUrl({ status: e.target.value, page: null })}
                className="select w-full sm:w-auto sm:min-w-48"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              {error && (
                <button type="button" onClick={retry} className="btn btn-outline btn-sm shrink-0" aria-label="Retry loading biographies">
                  <RefreshCw size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {error ? (
            <div className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">Could not load biographies</p>
                <p className="mt-1 text-sm text-muted">{error}</p>
              </div>
              <button type="button" onClick={retry} className="btn btn-outline btn-sm">
                <RefreshCw size={15} aria-hidden="true" /> Try again
              </button>
            </div>
          ) : loading && !data ? (
            <TableSkeleton />
          ) : items.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <p className="font-serif text-lg">No biographies found</p>
              <p className="mt-1 text-sm text-muted">Try a different search or status filter.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-sand/40 text-[11px] font-semibold uppercase tracking-wide text-muted">
                      <th scope="col" className="px-5 py-3 font-semibold sm:px-6">Biography</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Category</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Submitter</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Submitted</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                      <th scope="col" className="px-5 py-3 text-right font-semibold sm:px-6">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map((item) => (
                      <tr key={item.id} className={loading ? "opacity-60 transition-opacity" : "transition-colors hover:bg-paper/60"}>
                        <td className="px-5 py-4 sm:px-6">
                          <div className="flex items-center gap-3">
                            <Portrait name={item.fullName} className="h-9 w-9 shrink-0 text-xs" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{item.fullName}</p>
                              <p className="max-w-[220px] truncate text-[12px] text-muted">{item.tagline || "—"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[13px]">{item.category?.name || "—"}</td>
                        <td className="px-4 py-4">
                          <p className="text-[13px] font-medium">{item.submitter?.name || "—"}</p>
                          <p className="max-w-[180px] truncate text-[12px] text-muted">{item.submitter?.email || ""}</p>
                        </td>
                        <td className="px-4 py-4 text-[13px]">
                          <span>{formatDate(item.submittedAt)}</span>
                          <span className="block text-[12px] text-muted">{timeAgo(item.submittedAt)}</span>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={item.status} /></td>
                        <td className="px-5 py-4 text-right sm:px-6">
                          <Link
                            href={`/admin/biographies/${item.id}`}
                            className="text-[13px] font-semibold text-ember underline underline-offset-4 hover:text-ember-hover"
                            aria-label={`View biography: ${item.fullName}`}
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-[12px] text-muted" aria-live="polite">
                  Showing {start}–{end} of {total}
                </p>
                {pages > 1 && (
                  <nav aria-label="Biographies pagination" className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateUrl({ page: page - 1 })}
                      disabled={page <= 1}
                      aria-label="Previous page"
                      className="btn btn-outline btn-sm px-3"
                    >
                      <ChevronLeft size={15} aria-hidden="true" /> Prev
                    </button>
                    {paginationPages(page, pages).map((p, i) => (
                      p === "…" ? (
                        <span key={`gap-${i}`} className="px-1 text-muted">…</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => updateUrl({ page: p })}
                          aria-current={p === page ? "page" : undefined}
                          aria-label={`Go to page ${p}`}
                          className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-[13px] font-semibold transition ${
                            p === page ? "border-ember bg-ember text-white" : "border-line bg-white hover:border-ink"
                          }`}
                        >
                          {p}
                        </button>
                      )
                    ))}
                    <button
                      type="button"
                      onClick={() => updateUrl({ page: page + 1 })}
                      disabled={page >= pages}
                      aria-label="Next page"
                      className="btn btn-outline btn-sm px-3"
                    >
                      Next <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </div>
            </>
          )}
        </div>

        <p className="mt-4 text-[12px] text-muted">
          Select a biography to read the full submission and record a decision.
        </p>
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}

export default function AdminBiographiesPage() {
  return (
    <Suspense fallback={
      <AdminShell title="Biographies">
        <div className="card overflow-hidden"><TableSkeleton /></div>
      </AdminShell>
    }>
      <BiographiesContent />
    </Suspense>
  );
}
