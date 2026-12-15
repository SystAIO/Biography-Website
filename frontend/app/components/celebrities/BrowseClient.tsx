"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { Category, CelebrityCard } from "@/lib/types";
import CardPlate from "./CardPlate";

type BrowseResponse = {
  items: CelebrityCard[];
  total: number;
  pages: number;
  page: number;
};

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "az", label: "A to Z" },
  { value: "views", label: "Most viewed" },
  { value: "oldest", label: "Oldest first" },
];

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const chosen = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((value) => value >= 1 && value <= total)
    .sort((a, b) => a - b);
  const result: (number | "…")[] = [];
  chosen.forEach((value, index) => {
    if (index > 0 && value - chosen[index - 1] > 1) result.push("…");
    result.push(value);
  });
  return result;
}

export default function BrowseClient() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const category = params.get("category") || "";
  const query = params.get("q") || "";
  const sort = params.get("sort") || "newest";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [searchInput, setSearchInput] = useState(query);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<CelebrityCard[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const updateUrl = useCallback(
    (patch: Record<string, string | number>) => {
      const next = new URLSearchParams(params.toString());
      Object.entries(patch).forEach(([key, value]) => {
        const text = String(value);
        if (!text || (key === "page" && Number(value) <= 1)) next.delete(key);
        else next.set(key, text);
      });
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router]
  );

  useEffect(() => {
    let active = true;
    api<{ categories: Category[] }>("/categories")
      .then((data) => {
        if (active) setCategories(data.categories || []);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  useEffect(() => {
    if (searchInput === query) return;
    const timer = window.setTimeout(() => updateUrl({ q: searchInput.trim(), page: 1 }), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, query, updateUrl]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    if (query) qs.set("q", query);
    qs.set("sort", sort);
    qs.set("page", String(page));

    api<BrowseResponse>(`/celebrities?${qs.toString()}`)
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setPages(data.pages || 0);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
        setTotal(0);
        setPages(0);
        setError("We could not load biographies right now. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category, query, sort, page, retry]);

  const activeCategory = categories.find((item) => item.slug === category);
  const hasFilters = Boolean(category || query);

  return (
    <div className="mt-9">
      <div className="flex flex-wrap gap-2" aria-label="Filter by category">
        <button
          type="button"
          onClick={() => updateUrl({ category: "", page: 1 })}
          className={`btn btn-sm ${category ? "btn-outline" : "btn-dark"}`}
          aria-pressed={!category}
        >
          All
        </button>
        {categories.map((item) => (
          <button
            key={item.id || item.slug}
            type="button"
            onClick={() => updateUrl({ category: item.slug, page: 1 })}
            className={`btn btn-sm ${category === item.slug ? "btn-dark" : "btn-outline"}`}
            aria-pressed={category === item.slug}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-[290px]">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name"
            aria-label="Search by name"
            className="input pl-11"
          />
        </div>
        <div className="w-full max-w-[190px]">
          <label htmlFor="sort" className="sr-only">Sort biographies</label>
          <select
            id="sort"
            value={sort}
            onChange={(event) => updateUrl({ sort: event.target.value, page: 1 })}
            className="select"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        {!loading && total > 0 && (
          <p className="text-[12px] text-muted">
            {total} {total === 1 ? "biography" : "biographies"}
            {activeCategory ? ` in ${activeCategory.name}` : ""}
          </p>
        )}
      </div>

      {error ? (
        <div className="card mt-8 card-pad text-center">
          <p className="text-[14px] font-medium text-ink">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="btn btn-outline btn-sm mt-4">
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index}>
              <div className="skeleton aspect-square w-full rounded-2xl" />
              <div className="skeleton mt-4 h-5 w-2/3 rounded" />
              <div className="skeleton mt-2 h-4 w-1/2 rounded" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card mt-8 card-pad text-center">
          <h2 className="font-serif text-[22px]">No biographies found</h2>
          <p className="mt-2 text-[13px] text-muted">
            {hasFilters ? "Try a different search or category." : "Check back soon — new stories are published every week."}
          </p>
          {hasFilters && (
            <Link href="/celebrities" className="btn btn-outline btn-sm mt-5">
              Clear filters
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((person) => (
              <Link key={person.id} href={`/celebrities/${person.slug}`} className="group block min-w-0">
                <CardPlate
                  name={person.fullName}
                  src={person.profilePhoto}
                  className="aspect-square w-full transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg"
                  badge={
                    <span className="badge bg-white/95 text-[11px] text-ink">
                      {person.category?.name || "Biography"}
                    </span>
                  }
                />
                <div className="mt-3 flex items-start justify-between gap-3">
                  <h2 className="font-serif text-[18px] font-semibold group-hover:text-ember">{person.fullName}</h2>
                  <span className="mt-1 inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-muted group-hover:text-ember">
                    Read <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">{person.tagline}</p>
              </Link>
            ))}
          </div>

          {pages > 1 && (
            <nav className="mt-14 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => updateUrl({ page: page - 1 })}
                  className="btn btn-outline btn-sm"
                  aria-label="Previous page"
                >
                  Previous
                </button>
              )}
              {pageNumbers(page, pages).map((value, index) =>
                value === "…" ? (
                  <span key={`gap-${index}`} className="px-1 text-[13px] text-muted">…</span>
                ) : (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateUrl({ page: value })}
                    aria-current={value === page ? "page" : undefined}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border text-[13px] font-medium transition ${
                      value === page ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                    }`}
                  >
                    {value}
                  </button>
                )
              )}
              {page < pages && (
                <button type="button" onClick={() => updateUrl({ page: page + 1 })} className="btn btn-outline btn-sm">
                  Next <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
