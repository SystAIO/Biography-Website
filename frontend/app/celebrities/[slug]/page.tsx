import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { serverApi } from "@/lib/api";
import { ageFrom, formatDate } from "@/lib/format";
import type { Biography } from "@/lib/types";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import CardPlate from "@/app/components/celebrities/CardPlate";
import CertificateGrid from "@/app/components/celebrities/CertificateGrid";
import PublicationRow from "@/app/components/celebrities/PublicationRow";
import SectionNav, { type NavSection } from "@/app/components/celebrities/SectionNav";
import VideoPlayer from "@/app/components/celebrities/VideoPlayer";
import ViewTracker from "@/app/components/celebrities/ViewTracker";

type DetailResponse = { biography: Biography; preview: boolean };

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const SOCIAL_LABELS: Record<string, string> = {
  instagram: "Instagram",
  x: "X / Twitter",
  "x / twitter": "X / Twitter",
  twitter: "X / Twitter",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  youtube: "YouTube",
  website: "Website",
  web: "Website",
};

function appBase(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `${base}${value.startsWith("/") ? "" : "/"}${value}`;
}

function paragraphs(value?: string | null): string[] {
  return (value || "").split(/\n+/).map((part) => part.trim()).filter(Boolean);
}

function yearRange(start: number | null, end: number | null, present = false): string {
  if (present) return start ? `${start}–present` : "Present";
  if (start && end) return `${start}–${end}`;
  if (start) return String(start);
  if (end) return String(end);
  return "";
}

function socialLabel(platform: string): string {
  return SOCIAL_LABELS[platform.trim().toLowerCase()] || platform || "Website";
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-[12px]">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="max-w-[65%] text-right font-medium text-ink">{value || "—"}</dd>
    </div>
  );
}

function ChipGroup({ title, items }: { title: string; items: { name: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-7">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item, index) => (
          <span key={item.name || index} className="badge bg-sand text-ink">{item.name}</span>
        ))}
      </div>
    </div>
  );
}

function TimelineItem({ title, meta, description }: { title: string; meta: string; description?: string }) {
  return (
    <li className="flex gap-3">
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ember" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold leading-snug">{title}</p>
        {meta && <p className="mt-0.5 text-[12px] text-muted">{meta}</p>}
        {description && <p className="mt-1.5 text-[12px] leading-relaxed text-ink/70">{description}</p>}
      </div>
    </li>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await serverApi<DetailResponse>(`/celebrities/${encodeURIComponent(slug)}`, 60);
  const bio = data?.biography;
  const base = appBase();

  if (!bio) return { title: "Biography not found", robots: { index: false } };

  const canonical = `${base}/celebrities/${slug}`;
  const image = absoluteUrl(bio.profilePhoto, base);

  return {
    title: bio.fullName,
    description: bio.shortBio,
    alternates: { canonical },
    openGraph: {
      title: bio.fullName,
      description: bio.shortBio,
      url: canonical,
      type: "profile",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: bio.fullName,
      description: bio.shortBio,
      images: image ? [image] : undefined,
    },
  };
}

export default async function BiographyPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const wantsPreview = query.preview === "1";
  const suffix = wantsPreview ? "?preview=1" : "";

  const data = await serverApi<DetailResponse>(`/celebrities/${encodeURIComponent(slug)}${suffix}`, 60);
  if (!data?.biography) notFound();

  const bio = data.biography;
  const preview = wantsPreview || data.preview;
  const base = appBase();
  const canonical = `${base}/celebrities/${slug}`;

  const education = bio.education || [];
  const experiences = bio.experiences || [];
  const internships = bio.internships || [];
  const awards = bio.awards || [];
  const publications = bio.publications || [];
  const certificates = bio.certificates || [];
  const skills = bio.skills || [];
  const profileSkills = skills.filter((item) => item.kind === "skill");
  const strengths = skills.filter((item) => item.kind === "strength");
  const hobbies = skills.filter((item) => item.kind === "hobby");
  const socials = (bio.socialLinks || []).filter((link) => /^https?:\/\//i.test(link.url));

  const sections: NavSection[] = [{ id: "story", label: "Story" }];
  if (education.length || experiences.length || internships.length) {
    sections.push({ id: "education", label: "Education and career" });
  }
  if (skills.length) sections.push({ id: "skills", label: "Skills" });
  if (awards.length || publications.length) sections.push({ id: "awards", label: "Awards and publications" });
  if (certificates.length || strengths.length || hobbies.length) {
    sections.push({ id: "certificates", label: "Certificates and interests" });
  }

  const age = ageFrom(bio.dateOfBirth);
  const born = [formatDate(bio.dateOfBirth), age !== null ? `(${age})` : ""].filter(Boolean).join(" ");
  const basedIn = [bio.city, bio.country].filter(Boolean).join(", ");
  const storyParagraphs = [...paragraphs(bio.earlyLife), ...paragraphs(bio.lifeStory)];

  const personSchema = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: bio.fullName,
    description: bio.shortBio,
    url: canonical,
    jobTitle: bio.tagline,
    ...(absoluteUrl(bio.profilePhoto, base) ? { image: absoluteUrl(bio.profilePhoto, base) } : {}),
    ...(bio.dateOfBirth ? { birthDate: bio.dateOfBirth } : {}),
    ...(bio.birthplace ? { birthPlace: bio.birthplace } : {}),
    ...(education.length
      ? { alumniOf: education.map((item) => ({ "@type": "CollegeOrUniversity", name: item.institution })) }
      : {}),
    ...(skills.length ? { knowsAbout: skills.map((item) => item.name) } : {}),
    ...(socials.length ? { sameAs: socials.map((link) => link.url) } : {}),
  };
  const jsonLd = JSON.stringify(personSchema).replace(/</g, "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SiteHeader />
      <ViewTracker slug={bio.slug} />

      {preview && (
        <div className="bg-ember py-2 text-center text-[12px] font-semibold uppercase tracking-wide text-white">
          Preview, not public
        </div>
      )}

      <main>
        {/* Hero */}
        <section className="bg-navy text-white">
          <div className="container-page grid gap-10 py-12 min-[900px]:grid-cols-[240px_1fr] min-[900px]:items-center min-[900px]:py-16">
            <CardPlate
              shape="circle"
              name={bio.fullName}
              src={bio.profilePhoto}
              className="mx-auto h-[200px] w-[200px] ring-8 ring-white/10 min-[900px]:mx-0 min-[900px]:h-[230px] min-[900px]:w-[230px]"
              initialsClassName="text-[72px]"
              initialsStyle={{ color: "rgba(255,255,255,0.42)" }}
            />
            <div className="min-w-0">
              <Link
                href="/celebrities"
                className="inline-flex items-center gap-2 text-[12px] text-white/70 transition hover:text-white"
              >
                <ArrowLeft size={14} aria-hidden="true" /> All celebrities
              </Link>
              {bio.category && (
                <span className="badge mt-5 bg-white text-[11px] text-navy">{bio.category.name}</span>
              )}
              <h1 className="mt-4 text-[clamp(36px,4.6vw,58px)] text-white">{bio.fullName}</h1>
              <p className="mt-3 max-w-[650px] text-[14px] leading-[1.7] text-white/75">{bio.shortBio}</p>
              {socials.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {socials.map((link, index) => (
                    <a
                      key={link.id || index}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-white/40 px-4 py-2 text-[12px] font-medium text-white transition hover:bg-white/10"
                    >
                      {socialLabel(link.platform)}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Body */}
        <section className="bg-paper py-12">
          <div className="container-page grid gap-10 min-[900px]:grid-cols-[280px_minmax(0,1fr)] min-[900px]:gap-14">
            <aside className="min-w-0 self-start min-[900px]:sticky min-[900px]:top-[96px]">
              <div className="card p-5">
                <h2 className="font-serif text-[17px] font-semibold">Quick facts</h2>
                <dl className="mt-4 space-y-3">
                  <Fact label="Born" value={born} />
                  <Fact label="Birthplace" value={bio.birthplace} />
                  <Fact label="Based in" value={basedIn} />
                  <Fact label="Languages" value={bio.languages} />
                  <Fact label="Category" value={bio.category?.name || ""} />
                </dl>
              </div>
              <div className="mt-4">
                <SectionNav sections={sections} />
              </div>
            </aside>

            <div className="min-w-0 space-y-12">
              {/* Story */}
              <section id="story" className="scroll-mt-24">
                <p className="eyebrow">Early life</p>
                {storyParagraphs.length > 0 ? (
                  <div className="mt-4 space-y-4 text-[14px] leading-[1.8] text-ink/85">
                    {storyParagraphs.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-[14px] text-muted">More about {bio.fullName} is coming soon.</p>
                )}
                {bio.introVideo && (
                  <div className="mt-7">
                    <VideoPlayer url={bio.introVideo} name={bio.fullName} />
                  </div>
                )}
              </section>

              {/* Education and career */}
              {(education.length > 0 || experiences.length > 0 || internships.length > 0) && (
                <section id="education" className="scroll-mt-24 border-t border-line pt-10">
                  <h2 className="font-serif text-[28px]">Education and career</h2>
                  <div className="mt-6 grid gap-8 sm:grid-cols-2">
                    <div>
                      <h3 className="font-serif text-[16px] font-semibold">Education</h3>
                      {education.length > 0 ? (
                        <ul className="mt-4 space-y-5">
                          {education.map((item, index) => (
                            <TimelineItem
                              key={item.id || index}
                              title={item.institution}
                              meta={[item.degree, yearRange(item.startYear, item.endYear)].filter(Boolean).join(" · ")}
                              description={item.note}
                            />
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-[12px] text-muted">No education details added.</p>
                      )}
                    </div>
                    <div>
                      <h3 className="font-serif text-[16px] font-semibold">Work experience</h3>
                      {experiences.length > 0 ? (
                        <ul className="mt-4 space-y-5">
                          {experiences.map((item, index) => (
                            <TimelineItem
                              key={item.id || index}
                              title={[item.role, item.organisation].filter(Boolean).join(", ")}
                              meta={yearRange(item.startYear, item.endYear, item.present)}
                              description={item.description}
                            />
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-[12px] text-muted">No work experience added.</p>
                      )}
                    </div>
                  </div>
                  {internships.length > 0 && (
                    <div className="mt-9">
                      <h3 className="font-serif text-[16px] font-semibold">Internships &amp; volunteering</h3>
                      <ul className="mt-4 grid gap-5 sm:grid-cols-2">
                        {internships.map((item, index) => (
                          <TimelineItem
                            key={item.id || index}
                            title={[item.role, item.organisation].filter(Boolean).join(", ")}
                            meta={yearRange(item.startYear, item.endYear, item.present)}
                            description={item.description}
                          />
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {/* Skills */}
              {skills.length > 0 && (
                <section id="skills" className="scroll-mt-24 border-t border-line pt-10">
                  <h2 className="font-serif text-[28px]">Skills</h2>
                  {profileSkills.length > 0 && (
                    <div className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
                      {profileSkills.map((item, index) => (
                        <div key={item.id || index}>
                          <div className="flex items-center justify-between gap-4 text-[12px]">
                            <span className="font-medium">{item.name}</span>
                            <span className="shrink-0 text-muted">{item.proficiency}%</span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                            <div
                              className="h-full rounded-full bg-navy"
                              style={{ width: `${Math.max(0, Math.min(100, item.proficiency))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <ChipGroup title="Strengths" items={strengths} />
                  <ChipGroup title="Interests & hobbies" items={hobbies} />
                </section>
              )}

              {/* Awards and publications */}
              {(awards.length > 0 || publications.length > 0) && (
                <section id="awards" className="scroll-mt-24 border-t border-line pt-10">
                  <h2 className="font-serif text-[28px]">Awards and publications</h2>
                  {awards.length > 0 && (
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      {awards.map((award, index) => (
                        <article key={award.id || index} className="card overflow-hidden">
                          <div className="flex h-40 items-center justify-center overflow-hidden bg-sand">
                            {award.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={award.imageUrl} alt={award.title} className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-[12px] text-muted">Award photo</span>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="font-serif text-[15px] font-semibold">{award.title}</h3>
                            <p className="mt-1 text-[12px] text-muted">
                              {[award.awardedBy, award.year ? String(award.year) : ""].filter(Boolean).join(" · ")}
                            </p>
                            {award.description && (
                              <p className="mt-2 text-[12px] leading-relaxed text-ink/70">{award.description}</p>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  {publications.length > 0 && (
                    <div className="mt-5 space-y-3">
                      {publications.map((item, index) => (
                        <PublicationRow key={item.id || index} item={item} />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Certificates and interests */}
              {(certificates.length > 0 || strengths.length > 0 || hobbies.length > 0) && (
                <section id="certificates" className="scroll-mt-24 border-t border-line pt-10">
                  <h2 className="font-serif text-[28px]">Certificates and interests</h2>
                  {certificates.length > 0 && <CertificateGrid items={certificates} />}
                  <ChipGroup title="Strengths" items={strengths} />
                  <ChipGroup title="Interests & hobbies" items={hobbies} />
                </section>
              )}
            </div>
          </div>
          <div className="container-page mt-12 text-center text-[12px] text-muted">
            This page is generated from one template for every approved biography.
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
