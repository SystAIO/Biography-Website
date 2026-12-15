"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import StatusBadge from "@/app/components/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";

type Submission = {
  id: string;
  slug: string;
  status: string;
  fullName: string;
  tagline: string;
  shortBio?: string;
  submittedAt?: string | null;
  adminNote?: string | null;
  updatedAt?: string;
  category: { name: string } | null;
};

type Counts = {
  drafts: number;
  pending: number;
  approved: number;
  changesRequested: number;
  rejected: number;
};

type DashboardData = {
  items: Submission[];
  counts: Counts;
  user: { name: string; email: string };
};

function actionFor(item: Submission): { label: string; href: string } {
  if (item.status === "APPROVED") return { label: "View", href: `/celebrities/${item.slug}` };
  const href = `/dashboard/submit/${item.id}`;
  if (item.status === "PENDING") return { label: "Edit", href };
  if (item.status === "CHANGES_REQUESTED") return { label: "Fix and resubmit", href };
  if (item.status === "REJECTED") return { label: "Review and resubmit", href };
  return { label: "Continue", href };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    api<DashboardData>("/me/biographies")
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setError("We could not load your dashboard. Please refresh the page."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("submitted") === "1") setToast("Your biography was submitted for review.");
    else if (params.get("saved") === "1") setToast("Draft saved.");
    window.history.replaceState({}, "", window.location.pathname);
    const timer = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(timer);
  }, []);

  const firstName = data?.user.name?.trim().split(/\s+/)[0] || "there";
  const approved = data?.items.find((item) => item.status === "APPROVED");
  const noted = data?.items.find((item) => Boolean(item.adminNote));

  const stats = data ? [
    { label: "Drafts", value: data.counts.drafts },
    { label: "Pending review", value: data.counts.pending },
    { label: "Approved", value: data.counts.approved },
    { label: "Needs changes", value: data.counts.changesRequested },
  ] : [];

  return (
    <main className="min-h-screen bg-paper">
      <SiteHeader />

      <div className="container-page py-12 md:py-16">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-[36px] md:text-[46px]">Hello, {firstName}</h1>
            <p className="mt-3 text-[15px] text-muted">
              Track the review of your biography and manage updates.
            </p>
          </div>
          <Link href="/dashboard/submit" className="btn btn-primary shrink-0">
            <Plus size={16} aria-hidden="true" /> Submit new biography
          </Link>
        </div>

        {error && (
          <div role="alert" className="mt-8 rounded-xl border border-[#e3b6ad] bg-[#fdf5f3] p-4 text-[14px] text-[#A3301A]">
            {error}
          </div>
        )}

        {!data && !error && (
          <div className="mt-10 space-y-8">
            <div className="skeleton h-24 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((key) => <div key={key} className="skeleton h-28 rounded-2xl" />)}
            </div>
            <div className="skeleton h-80 w-full rounded-2xl" />
          </div>
        )}

        {data && (
          <>
            {approved && (
              <section className="mt-10 flex flex-col gap-4 rounded-2xl border border-[#cfe8d8] bg-[#EAF6EE] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success text-white">
                    <Check size={20} aria-hidden="true" />
                  </span>
                  <p className="text-[15px] leading-relaxed">
                    <strong className="font-semibold">
                      Your biography was approved. It is now live on CelebBio under {approved.category?.name || "its category"}.
                    </strong>
                  </p>
                </div>
                <Link
                  href={`/celebrities/${approved.slug}`}
                  className="inline-flex shrink-0 items-center gap-2 text-[13px] font-semibold text-success hover:underline"
                >
                  View public page <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>
            )}

            <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="card card-pad !p-5 md:!p-6">
                  <p className="font-serif text-[34px] leading-none md:text-[40px]">{stat.value}</p>
                  <p className="mt-3 text-[12px] font-medium uppercase tracking-[1px] text-muted">{stat.label}</p>
                </div>
              ))}
            </div>

            <section className="mt-12">
              <h2 className="font-serif text-[27px] md:text-[32px]">Your submissions</h2>
              {data.items.length === 0 ? (
                <div className="card card-pad mt-5 flex flex-col items-center gap-4 py-14 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sand text-muted">
                    <Plus size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-serif text-[21px]">No biographies yet</h3>
                    <p className="mt-2 text-[14px] text-muted">
                      Start with the basics and add the rest at your own pace.
                    </p>
                  </div>
                  <Link href="/dashboard/submit" className="btn btn-primary">Submit new biography</Link>
                </div>
              ) : (
                <div className="card mt-5 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="hidden w-full min-w-[720px] text-left md:table">
                      <thead>
                        <tr className="border-b border-line bg-paper/60 text-[11px] font-semibold uppercase tracking-[1.1px] text-muted">
                          <th scope="col" className="px-6 py-4">Biography</th>
                          <th scope="col" className="px-4 py-4">Category</th>
                          <th scope="col" className="px-4 py-4">Submitted</th>
                          <th scope="col" className="px-4 py-4">Status</th>
                          <th scope="col" className="px-6 py-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.items.map((item) => {
                          const action = actionFor(item);
                          return (
                            <tr key={item.id} className="border-b border-line/70 last:border-0 hover:bg-paper/50">
                              <td className="px-6 py-5">
                                <p className="font-medium">{item.fullName || "Untitled biography"}</p>
                                {item.tagline && <p className="mt-1 text-[12px] text-muted">{item.tagline}</p>}
                              </td>
                              <td className="px-4 py-5 text-[13px] text-muted">{item.category?.name || "—"}</td>
                              <td className="px-4 py-5 text-[13px] text-muted">{formatDate(item.submittedAt)}</td>
                              <td className="px-4 py-5"><StatusBadge status={item.status} /></td>
                              <td className="px-6 py-5 text-right">
                                <Link href={action.href} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ember hover:text-ember-hover">
                                  {action.label} <ArrowRight size={14} aria-hidden="true" />
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="divide-y divide-line md:hidden">
                    {data.items.map((item) => {
                      const action = actionFor(item);
                      return (
                        <div key={item.id} className="flex flex-col gap-3 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-medium">{item.fullName || "Untitled biography"}</p>
                              {item.tagline && <p className="mt-0.5 truncate text-[12px] text-muted">{item.tagline}</p>}
                            </div>
                            <StatusBadge status={item.status} />
                          </div>
                          <div className="flex items-center gap-3 text-[12px] text-muted">
                            <span>{item.category?.name || "Uncategorised"}</span>
                            <span aria-hidden="true">·</span>
                            <span>Submitted {formatDate(item.submittedAt)}</span>
                          </div>
                          <Link href={action.href} className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ember hover:text-ember-hover">
                            {action.label} <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {noted?.adminNote && (
              <section className="card card-pad mt-8">
                <h2 className="font-serif text-[21px]">Latest feedback</h2>
                <div className="mt-4 rounded-xl border border-line bg-paper/60 p-4">
                  <p className="text-[13px] font-semibold">
                    Admin note on the {noted.category?.name?.toLowerCase() || "author"} page:
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink/80">{noted.adminNote}</p>
                  <Link href={`/dashboard/submit/${noted.id}`} className="mt-3 inline-block text-[13px] font-semibold text-ember hover:text-ember-hover">
                    Update this biography
                  </Link>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
      <SiteFooter />
    </main>
  );
}
