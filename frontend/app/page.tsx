import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { serverApi } from "@/lib/api";
import { plural } from "@/lib/format";
import type { Category, CelebrityCard } from "@/lib/types";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import CardPlate from "@/app/components/celebrities/CardPlate";
import HomeSearch from "@/app/components/home/HomeSearch";

type Stats = { published: number; categories: number; approvedPercent: number };

const FEATURED_COLOURS = ["#1E2A4A", "#8C2F3B", "#1F5A50", "#7A5A29"];

const FALLBACK_STATS: Stats = { published: 12, categories: 6, approvedPercent: 100 };

const FALLBACK_CATEGORIES: Category[] = [
  { id: "actors", name: "Actors", slug: "actors", biographyCount: 24 },
  { id: "singers", name: "Singers", slug: "singers", biographyCount: 18 },
  { id: "athletes", name: "Athletes", slug: "athletes", biographyCount: 15 },
  { id: "directors", name: "Directors", slug: "directors", biographyCount: 9 },
  { id: "authors", name: "Authors", slug: "authors", biographyCount: 11 },
  { id: "entrepreneurs", name: "Entrepreneurs", slug: "entrepreneurs", biographyCount: 7 },
];

const FALLBACK_FEATURED: CelebrityCard[] = [
  {
    id: "aarav-mehta", slug: "aarav-mehta", fullName: "Aarav Mehta",
    tagline: "Actor", shortBio: "Stage-to-screen storyteller from Mumbai", city: "Mumbai",
    category: { name: "Actor", slug: "actors" },
  },
  {
    id: "naina-kapoor", slug: "naina-kapoor", fullName: "Naina Kapoor",
    tagline: "Singer", shortBio: "Playback vocalist and folk revivalist", city: "Delhi",
    category: { name: "Singer", slug: "singers" },
  },
  {
    id: "kabir-rao", slug: "kabir-rao", fullName: "Kabir Rao",
    tagline: "Athlete", shortBio: "Middle-distance champion from Hyderabad", city: "Hyderabad",
    category: { name: "Athlete", slug: "athletes" },
  },
  {
    id: "ishita-verma", slug: "ishita-verma", fullName: "Ishita Verma",
    tagline: "Director", shortBio: "Documentary filmmaker and screenwriter", city: "Pune",
    category: { name: "Director", slug: "directors" },
  },
];

const STEPS = [
  {
    number: "01",
    title: "Submit your biography",
    copy: "Sign up, verify your email with an OTP and fill in your story, career, awards and media.",
  },
  {
    number: "02",
    title: "Editors review",
    copy: "An admin checks every submission for accuracy and can approve it, reject it or ask for changes.",
  },
  {
    number: "03",
    title: "Go live",
    copy: "Approved biographies get their own public page and appear in the right category.",
  },
];

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-serif text-[26px] leading-none text-ink">{value}</p>
      <p className="mt-2 text-[11px] text-muted">{label}</p>
    </div>
  );
}

export default async function HomePage() {
  const [statsResult, categoriesResult, featuredResult] = await Promise.all([
    serverApi<Stats>("/stats", 60),
    serverApi<{ categories: Category[] }>("/categories", 60),
    serverApi<{ items: CelebrityCard[] }>("/celebrities/featured", 60),
  ]);

  const stats: Stats = statsResult ?? FALLBACK_STATS;
  const categories = categoriesResult?.categories?.length ? categoriesResult.categories.slice(0, 6) : FALLBACK_CATEGORIES;
  const featured = featuredResult?.items?.length ? featuredResult.items.slice(0, 4) : FALLBACK_FEATURED;
  const hero = featured[0];

  return (
    <>
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="bg-paper">
          <div className="container-page grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1fr_400px]">
            <div>
              <p className="eyebrow">Verified celeb biographies</p>
              <h1 className="mt-5 max-w-[620px] text-[clamp(38px,4.8vw,60px)]">
                The stories behind <br className="hidden sm:block" /> the stardom.
              </h1>
              <p className="mt-5 max-w-[490px] text-[14px] leading-[1.7] text-muted">
                Read editor-verified biographies of the people who shaped film, music, sport and business, or submit your story and let our team publish it.
              </p>
              <div className="mt-7">
                <HomeSearch />
              </div>
              <div className="mt-9 flex flex-wrap gap-x-10 gap-y-5">
                <Stat value={`${stats.published}+`} label="Published biographies" />
                <Stat value={String(stats.categories)} label="Categories" />
                <Stat value={`${stats.approvedPercent}%`} label="Admin approved" />
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[380px] lg:ml-auto">
              <CardPlate
                shape="arch"
                name={hero.fullName}
                src={hero.profilePhoto}
                color="#1E2A4A"
                className="h-[420px] w-full sm:h-[460px]"
                initialsClassName="text-[120px]"
                initialsStyle={{ color: "rgba(255,255,255,0.22)" }}
              >
                <div className="absolute inset-x-3 bottom-3 z-20 flex items-center gap-3 rounded-xl bg-white p-3 shadow-lg">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-[15px] font-semibold text-ink">{hero.fullName}</p>
                    <p className="truncate text-[11px] text-muted">
                      {hero.category?.name || "Biography"}{hero.city ? ` · ${hero.city}` : ""}
                    </p>
                  </div>
                  <Link href={`/celebrities/${hero.slug}`} className="btn btn-dark btn-sm shrink-0">
                    Read
                  </Link>
                </div>
              </CardPlate>
              <span className="badge absolute -left-2 top-9 z-30 bg-white text-ink shadow-md">
                <Check size={13} strokeWidth={3} className="text-success" aria-hidden="true" />
                Verified by editors
              </span>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="bg-sand py-16">
          <div className="container-page">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Browse</p>
                <h2 className="section-title mt-3">Find people by what they do</h2>
              </div>
              <Link href="/celebrities" className="btn btn-outline btn-sm">
                All categories
              </Link>
            </div>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category, index) => (
                <Link
                  key={category.id || category.slug}
                  href={`/celebrities?category=${encodeURIComponent(category.slug)}`}
                  className="card flex items-center gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span className="font-serif text-[26px] leading-none text-ember">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-serif text-[19px] font-semibold">{category.name}</span>
                    <span className="mt-0.5 block text-[12px] text-muted">
                      {plural(category.biographyCount ?? 0, "biography", "biographies")}
                    </span>
                  </span>
                  <ArrowUpRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Featured */}
        <section className="bg-paper py-16">
          <div className="container-page">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Popular now</p>
                <h2 className="section-title mt-3">Featured biographies</h2>
              </div>
              <Link href="/celebrities" className="inline-flex items-center gap-1.5 text-[13px] font-semibold hover:text-ember">
                View all <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((person, index) => (
                <Link key={person.id} href={`/celebrities/${person.slug}`} className="group block min-w-0">
                  <CardPlate
                    name={person.fullName}
                    src={person.profilePhoto}
                    color={FEATURED_COLOURS[index % FEATURED_COLOURS.length]}
                    className="aspect-square w-full transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg"
                    badge={
                      <span className="badge bg-white/95 text-[11px] text-ink">
                        {person.category?.name || "Biography"}
                      </span>
                    }
                  />
                  <h3 className="mt-4 truncate font-serif text-[18px] font-semibold group-hover:text-ember">
                    {person.fullName}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">
                    {person.shortBio || person.tagline}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="bg-ink py-16 text-white">
          <div className="container-page">
            <p className="eyebrow">How it works</p>
            <h2 className="section-title mt-3 max-w-[680px] text-white">
              From your story to a published page
            </h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.number} className="rounded-2xl border border-white/15 p-6">
                  <p className="font-serif text-[28px] leading-none text-ember">{step.number}</p>
                  <h3 className="mt-4 font-serif text-[18px] font-semibold text-white">{step.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-white/60">{step.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-paper py-16">
          <div className="container-page">
            <div className="flex flex-col gap-6 rounded-2xl bg-sand p-8 md:flex-row md:items-center md:justify-between md:p-10">
              <div>
                <h2 className="font-serif text-[30px]">Have a story worth telling?</h2>
                <p className="mt-2 max-w-[620px] text-[13px] leading-relaxed text-muted">
                  Create an account, verify your email with a one-time code and send your biography for review. You will be notified the moment it is approved.
                </p>
              </div>
              <Link href="/signup" className="btn btn-primary shrink-0 self-start md:self-auto">
                Create your account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
