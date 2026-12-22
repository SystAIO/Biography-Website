"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, Loader2 } from "lucide-react";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import StatusBadge from "@/app/components/StatusBadge";
import { api, patch, post, ApiError } from "@/lib/api";
import type {
  Award, Biography, BiographyFormData, Category, Certificate, Education,
  Experience, Publication, Skill, SocialLink,
} from "@/lib/types";
import { Field, SelectField, TextareaField, TextField, YearField } from "./FormFields";
import RepeatableSection from "./RepeatableSection";
import UploadField from "./UploadField";

type FormState = {
  fullName: string;
  tagline: string;
  categoryId: string;
  dateOfBirth: string;
  birthplace: string;
  city: string;
  country: string;
  gender: string;
  languages: string;
  profilePhoto: string;
  shortBio: string;
  earlyLife: string;
  lifeStory: string;
  introVideo: string;
  contactEmail: string;
  contactPhone: string;
  references: string;
  education: Education[];
  experiences: Experience[];
  internships: Experience[];
  awards: Award[];
  publications: Publication[];
  certificates: Certificate[];
  skills: Skill[];
  socialLinks: SocialLink[];
};

type ListKey =
  | "education" | "experiences" | "internships" | "awards"
  | "publications" | "certificates" | "skills" | "socialLinks";
type ItemOf<K extends ListKey> = FormState[K][number];

const sections = [
  { id: "basic", label: "Basic information" },
  { id: "story", label: "Your story" },
  { id: "work", label: "Education and work" },
  { id: "awards", label: "Awards and publications" },
  { id: "skills", label: "Skills and interests" },
  { id: "social", label: "Social and media" },
  { id: "psychometric", label: "Psychometric test" },
];

const socialPlatforms = [
  ["instagram", "Instagram"],
  ["x", "X (Twitter)"],
  ["linkedin", "LinkedIn"],
] as const;

function blankSkill(): Skill {
  return { name: "", proficiency: 50, kind: "skill" };
}

function emptyForm(): FormState {
  return {
    fullName: "", tagline: "", categoryId: "", dateOfBirth: "", birthplace: "",
    city: "", country: "", gender: "", languages: "", profilePhoto: "",
    shortBio: "", earlyLife: "", lifeStory: "", introVideo: "",
    contactEmail: "", contactPhone: "", references: "",
    education: [], experiences: [], internships: [], awards: [], publications: [],
    certificates: [], skills: [blankSkill()],
    socialLinks: socialPlatforms.map(([platform]) => ({ platform, url: "" })),
  };
}

function withSocialDefaults(links: SocialLink[]): SocialLink[] {
  const defaults = socialPlatforms.map(([platform]) => {
    const found = links.find((link) => link.platform === platform);
    return found ? { ...found } : { platform, url: "" };
  });
  const extras = links.filter((link) => !socialPlatforms.some(([platform]) => platform === link.platform));
  return [...defaults, ...extras];
}

function fromBiography(biography: Biography): FormState {
  const skills = (biography.skills || []).filter((skill) => skill.kind !== "hobby");
  return {
    fullName: biography.fullName || "",
    tagline: biography.tagline || "",
    categoryId: biography.categoryId || "",
    dateOfBirth: biography.dateOfBirth || "",
    birthplace: biography.birthplace || "",
    city: biography.city || "",
    country: biography.country || "",
    gender: biography.gender || "",
    languages: biography.languages || "",
    profilePhoto: biography.profilePhoto || "",
    shortBio: biography.shortBio || "",
    earlyLife: biography.earlyLife || "",
    lifeStory: biography.lifeStory || "",
    introVideo: biography.introVideo || "",
    contactEmail: biography.contactEmail || "",
    contactPhone: biography.contactPhone || "",
    references: biography.references || "",
    education: biography.education || [],
    experiences: biography.experiences || [],
    internships: biography.internships || [],
    awards: biography.awards || [],
    publications: biography.publications || [],
    certificates: biography.certificates || [],
    skills: skills.length ? skills : [blankSkill()],
    socialLinks: withSocialDefaults(biography.socialLinks || []),
  };
}

function toPayload(state: FormState, hobbies: string): BiographyFormData {
  const hobbySkills: Skill[] = hobbies
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name, proficiency: 100, kind: "hobby" }));

  return {
    fullName: state.fullName.trim(),
    tagline: state.tagline.trim(),
    categoryId: state.categoryId || null,
    dateOfBirth: state.dateOfBirth || null,
    birthplace: state.birthplace.trim(),
    city: state.city.trim(),
    country: state.country.trim(),
    gender: state.gender,
    languages: state.languages.trim(),
    profilePhoto: state.profilePhoto,
    shortBio: state.shortBio.trim(),
    earlyLife: state.earlyLife,
    lifeStory: state.lifeStory,
    introVideo: state.introVideo.trim(),
    contactEmail: state.contactEmail.trim(),
    contactPhone: state.contactPhone.trim(),
    references: state.references,
    education: state.education,
    experiences: state.experiences,
    internships: state.internships,
    awards: state.awards,
    publications: state.publications,
    certificates: state.certificates,
    skills: [...state.skills.filter((skill) => skill.kind !== "hobby"), ...hobbySkills],
    socialLinks: state.socialLinks.filter((link) => link.url.trim()),
  };
}

const blankEducation = (): Education => ({ institution: "", degree: "", startYear: null, endYear: null, note: "" });
const blankExperience = (): Experience => ({
  organisation: "", role: "", startYear: null, endYear: null, present: false, description: "",
});
const blankAward = (): Award => ({ title: "", awardedBy: "", year: null, description: "", imageUrl: "" });
const blankPublication = (): Publication => ({ title: "", publisher: "", year: null, description: "", pdfUrl: "" });
const blankCertificate = (): Certificate => ({ title: "", issuer: "", year: null, fileUrl: "" });

function autosaveLabel(
  saveState: string, lastSaved: Date | null, now: number, hasName: boolean,
): string {
  if (saveState === "saving") return "Saving…";
  if (saveState === "error") return "Could not save. Try “Save draft”.";
  if (!lastSaved) return hasName ? "Not saved yet" : "Add a full name to start saving";
  const seconds = Math.max(0, Math.floor((now - lastSaved.getTime()) / 1000));
  if (seconds < 10) return "Autosaved just now";
  if (seconds < 60) return `Autosaved ${seconds} seconds ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Autosaved ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  return `Autosaved ${hours} hour${hours === 1 ? "" : "s"} ago`;
}

export default function BiographyForm({ id }: { id?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadedBio, setLoadedBio] = useState<Biography | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [hobbies, setHobbies] = useState("");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [psychStatus, setPsychStatus] = useState<"none" | "in_progress" | "submitted">("none");

  const formRef = useRef(form);
  const hobbiesRef = useRef(hobbies);
  const dirtyRef = useRef(false);
  const idRef = useRef<string | undefined>(id);
  const savingRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { hobbiesRef.current = hobbies; }, [hobbies]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);
  useEffect(() => {
    api<{ attempt: { status: string } | null }>("/psychometric/attempt")
      .then((data) => {
        if (data.attempt) setPsychStatus(data.attempt.status as "in_progress" | "submitted");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    api<{ categories: Category[] }>("/categories")
      .then((data) => { if (active) setCategories(data.categories || []); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    api<{ biography: Biography }>(`/me/biographies/${id}`)
      .then((data) => {
        if (!active) return;
        const next = fromBiography(data.biography);
        formRef.current = next;
        setForm(next);
        setHobbies(
          (data.biography.skills || [])
            .filter((skill) => skill.kind === "hobby")
            .map((skill) => skill.name)
            .join(", "),
        );
        setLoadedBio(data.biography);
        setLastSaved(data.biography.updatedAt ? new Date(data.biography.updatedAt) : null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof ApiError ? error.message : "Could not load this biography.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleError = useCallback((error: unknown) => {
    if (error instanceof ApiError) {
      if (error.fields && Object.keys(error.fields).length > 0) {
        setErrors(error.fields);
        setFormError("Please check the highlighted fields.");
      } else {
        setFormError(error.message);
      }
    } else {
      setFormError("Something went wrong. Please try again.");
    }
  }, []);

  const persist = useCallback(async (): Promise<string> => {
    if (idRef.current) return idRef.current;
    const created = await post<{ id: string }>("/me/biographies", toPayload(formRef.current, hobbiesRef.current));
    idRef.current = created.id;
    router.replace(`/dashboard/submit/${created.id}`);
    return created.id;
  }, [router]);

  const saveNow = useCallback(async (force = false) => {
    if (!dirtyRef.current && !force) return;
    if (savingRef.current) return;
    if (!formRef.current.fullName.trim()) {
      setSaveState("idle");
      return;
    }
    savingRef.current = true;
    setSaveState("saving");
    try {
      const currentId = await persist();
      await patch(`/me/biographies/${currentId}`, toPayload(formRef.current, hobbiesRef.current));
      dirtyRef.current = false;
      setLastSaved(new Date());
      setSaveState("saved");
      setErrors((previous) => (Object.keys(previous).length ? {} : previous));
    } catch (error) {
      setSaveState("error");
      handleError(error);
    } finally {
      savingRef.current = false;
    }
  }, [handleError, persist]);

  useEffect(() => {
    const timer = setInterval(() => { void saveNow(); }, 10_000);
    return () => clearInterval(timer);
  }, [saveNow]);

  function queueSave() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { void saveNow(); }, 700);
  }

  function change(updater: (previous: FormState) => FormState) {
    setForm((previous) => {
      const next = updater(previous);
      formRef.current = next;
      return next;
    });
    dirtyRef.current = true;
    setErrors((previous) => (Object.keys(previous).length ? {} : previous));
    setFormError("");
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    change((previous) => ({ ...previous, [key]: value }));
  }

  function updateAt<K extends ListKey>(key: K, index: number, patch: Partial<ItemOf<K>>) {
    change((previous) => {
      const list = previous[key].slice();
      list[index] = { ...list[index], ...patch };
      return { ...previous, [key]: list } as FormState;
    });
  }

  function removeAt<K extends ListKey>(key: K, index: number) {
    change((previous) => ({ ...previous, [key]: previous[key].filter((_, i) => i !== index) }) as FormState);
  }

  function err(path: string) {
    return errors[path];
  }

  function socialValue(platform: string) {
    return form.socialLinks.find((link) => link.platform === platform)?.url || "";
  }

  function setSocial(platform: string, url: string) {
    change((previous) => ({
      ...previous,
      socialLinks: previous.socialLinks.some((link) => link.platform === platform)
        ? previous.socialLinks.map((link) => (link.platform === platform ? { ...link, url } : link))
        : [...previous.socialLinks, { platform, url }],
    }));
  }

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit() {
    setFormError("");
    setErrors({});
    setSubmitting(true);
    try {
      if (!formRef.current.fullName.trim()) {
        throw new ApiError("Please add a full name before submitting.", 400, { fullName: "Full name is required." });
      }
      const currentId = await persist();
      await post(`/me/biographies/${currentId}/submit`, toPayload(formRef.current, hobbiesRef.current));
      dirtyRef.current = false;
      router.push("/dashboard?submitted=1");
    } catch (error) {
      handleError(error);
      setSubmitting(false);
    }
  }

  async function handleSaveDraft() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    await saveNow(true);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-paper">
        <SiteHeader />
        <div className="container-page py-14">
          <div className="skeleton h-10 w-64" />
          <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
            <div className="space-y-3"><div className="skeleton h-5 w-40" /><div className="skeleton h-5 w-48" /><div className="skeleton h-5 w-44" /></div>
            <div className="space-y-6"><div className="skeleton h-72 w-full" /><div className="skeleton h-64 w-full" /></div>
          </div>
        </div>
        <SiteFooter />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="container-page py-10 md:py-14">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-[13px] font-medium text-muted hover:text-ember">
          <ArrowLeft size={15} aria-hidden="true" /> Back to dashboard
        </Link>

        <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:gap-12">
          <aside className="h-fit w-full shrink-0 lg:sticky lg:top-24 lg:w-[220px]">
            <h2 className="font-serif text-[20px]">Your biography</h2>
            <nav aria-label="Form sections" className="mt-4 flex flex-col gap-1">
              {sections.map((section, index) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 text-left text-[13px] font-medium text-muted transition-colors hover:bg-sand hover:text-ink"
                >
                  <span className="font-serif text-[15px] text-ember">{index + 1}</span>
                  {section.label}
                </button>
              ))}
            </nav>
            <p className="mt-5 px-2 text-[12px] text-muted" aria-live="polite">
              {autosaveLabel(saveState, lastSaved, now, Boolean(form.fullName.trim()))}
            </p>
          </aside>

          <div className="min-w-0 w-full max-w-[860px] flex-1 space-y-6">
            <header>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-serif text-[32px] md:text-[40px]">Your biography</h1>
                {loadedBio && <StatusBadge status={loadedBio.status} />}
              </div>
              <p className="mt-2 text-[14px] text-muted">
                Fill in each section at your own pace. Your changes are saved automatically.
              </p>
            </header>

            {loadError && (
              <div role="alert" className="rounded-xl border border-[#e3b6ad] bg-[#fdf5f3] p-4 text-[14px] text-[#A3301A]">
                {loadError}
                <Link href="/dashboard" className="ml-2 font-semibold underline">Return to dashboard</Link>
              </div>
            )}
            {formError && (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#e3b6ad] bg-[#fdf5f3] p-4 text-[14px] text-[#A3301A]">
                <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}
            {loadedBio?.adminNote && (
              <div className="rounded-xl border border-line bg-[#fffaf4] p-4 text-[14px]">
                <span className="font-semibold text-ember">Admin note:</span>{" "}
                <span className="text-ink/80">{loadedBio.adminNote}</span>
              </div>
            )}

            <form onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }} onBlur={queueSave} noValidate>
              {/* 1 — Basic information */}
              <section id="basic" className="card card-pad scroll-mt-24">
                <h2 className="font-serif text-[24px]">Basic information</h2>
                <p className="mt-1 text-[13px] text-muted">The essentials people will see first.</p>
                <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                  <TextField
                    id="fullName" label="Full name" required value={form.fullName}
                    onChange={(value) => setField("fullName", value)} error={err("fullName")}
                    placeholder="e.g. Aarav Sharma"
                  />
                  <TextField
                    id="tagline" label="Profession or tagline" value={form.tagline}
                    onChange={(value) => setField("tagline", value)} error={err("tagline")}
                    placeholder="Actor · Filmmaker"
                  />
                  <SelectField
                    id="categoryId" label="Category" required value={form.categoryId}
                    onChange={(value) => setField("categoryId", value)} error={err("categoryId")}
                    placeholder={categories.length ? "Choose a category" : "Loading categories…"}
                    options={categories.map((category) => ({ value: category.id, label: category.name }))}
                  />
                  <TextField
                    id="dateOfBirth" label="Date of birth" type="date" value={form.dateOfBirth}
                    onChange={(value) => setField("dateOfBirth", value)} error={err("dateOfBirth")}
                  />
                  <Field id="city" label="City and country">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="city" className="input" value={form.city} placeholder="City"
                        aria-label="City" onChange={(event) => setField("city", event.target.value)}
                      />
                      <input
                        id="country" className="input" value={form.country} placeholder="Country"
                        aria-label="Country" onChange={(event) => setField("country", event.target.value)}
                      />
                    </div>
                  </Field>
                  <SelectField
                    id="gender" label="Gender" value={form.gender}
                    onChange={(value) => setField("gender", value)}
                    placeholder="Prefer not to say"
                    options={["Female", "Male", "Non-binary", "Other"].map((value) => ({ value, label: value }))}
                  />
                  <TextField
                    id="languages" label="Languages (optional)" value={form.languages}
                    onChange={(value) => setField("languages", value)}
                    placeholder="English, Hindi"
                  />
                </div>
                <div className="mt-6">
                  <UploadField
                    id="profilePhoto" label="Profile photo" value={form.profilePhoto}
                    onChange={(value) => setField("profilePhoto", value)} kind="profile"
                    accept="image/jpeg,image/png,image/webp" circle
                    hint="Drag a photo here or browse. JPG or PNG, up to 5 MB." error={err("profilePhoto")}
                  />
                </div>
              </section>

              {/* 2 — Your story */}
              <section id="story" className="card card-pad mt-6 scroll-mt-24">
                <h2 className="font-serif text-[24px]">Your story</h2>
                <p className="mt-1 text-[13px] text-muted">Tell us what makes you, you.</p>
                <div className="mt-6 space-y-5">
                  <TextareaField
                    id="shortBio" label="Short bio" required rows={3} maxLength={150}
                    value={form.shortBio} onChange={(value) => setField("shortBio", value)}
                    error={err("shortBio") || (form.shortBio.length > 150 ? "Short bio must be 150 characters or fewer." : undefined)}
                    hint="Shown on your card and at the top of your page. Hard limit of 150 characters."
                    counter={`${form.shortBio.length} / 150`}
                  />
                  <TextareaField
                    id="earlyLife" label="Early life" rows={5} value={form.earlyLife}
                    onChange={(value) => setField("earlyLife", value)}
                    placeholder="Where you grew up, your first steps into your craft…"
                  />
                  <TextareaField
                    id="lifeStory" label="Cover letter / longer life story (optional)" rows={7} value={form.lifeStory}
                    onChange={(value) => setField("lifeStory", value)}
                    placeholder="Anything else you would like our editors and readers to know."
                  />
                </div>
              </section>

              {/* 3 — Education and work */}
              <section id="work" className="card card-pad mt-6 scroll-mt-24">
                <h2 className="font-serif text-[24px]">Education and work</h2>
                <p className="mt-1 text-[13px] text-muted">Your training, roles and contributions.</p>

                <RepeatableSection
                  heading="Education" singular="education" addLabel="Add education"
                  items={form.education}
                  onChange={(items) => setField("education", items)}
                  createItem={blankEducation}
                  renderItem={({ item, index, update }) => (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField
                          id={`education.${index}.institution`} label="Institution" value={item.institution}
                          onChange={(value) => update({ institution: value })}
                          error={err(`education.${index}.institution`)}
                        />
                        <TextField
                          id={`education.${index}.degree`} label="Degree" value={item.degree}
                          onChange={(value) => update({ degree: value })}
                          error={err(`education.${index}.degree`)}
                        />
                        <YearField
                          id={`education.${index}.startYear`} label="Start year" value={item.startYear}
                          onChange={(value) => update({ startYear: value })}
                        />
                        <YearField
                          id={`education.${index}.endYear`} label="End year" value={item.endYear}
                          onChange={(value) => update({ endYear: value })}
                        />
                      </div>
                      <TextField
                        id={`education.${index}.note`} label="Note (optional)" value={item.note}
                        onChange={(value) => update({ note: value })} className="mt-4"
                      />
                    </>
                  )}
                />

                <RepeatableSection
                  heading="Work experience" singular="experience" addLabel="Add work experience"
                  items={form.experiences}
                  onChange={(items) => setField("experiences", items)}
                  createItem={blankExperience}
                  renderItem={({ item, index, update }) => (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField
                          id={`experiences.${index}.organisation`} label="Organisation" value={item.organisation}
                          onChange={(value) => update({ organisation: value })}
                          error={err(`experiences.${index}.organisation`)}
                        />
                        <TextField
                          id={`experiences.${index}.role`} label="Role" value={item.role}
                          onChange={(value) => update({ role: value })}
                          error={err(`experiences.${index}.role`)}
                        />
                        <YearField
                          id={`experiences.${index}.startYear`} label="Start year" value={item.startYear}
                          onChange={(value) => update({ startYear: value })}
                        />
                        <YearField
                          id={`experiences.${index}.endYear`} label="End year" value={item.endYear}
                          onChange={(value) => update({ endYear: value })}
                        />
                      </div>
                      <label className="mt-4 flex w-fit items-center gap-2 text-[13px] font-medium">
                        <input
                          type="checkbox" className="h-4 w-4 accent-ember"
                          checked={item.present}
                          onChange={(event) => update({ present: event.target.checked, endYear: event.target.checked ? null : item.endYear })}
                        />
                        I am currently in this role
                      </label>
                      <TextareaField
                        id={`experiences.${index}.description`} label="Description (optional)" rows={2} value={item.description}
                        onChange={(value) => update({ description: value })} className="mt-4"
                      />
                    </>
                  )}
                />

                <RepeatableSection
                  heading="Internships & volunteering" singular="internship" addLabel="Add internship"
                  items={form.internships}
                  onChange={(items) => setField("internships", items)}
                  createItem={blankExperience}
                  renderItem={({ item, index, update }) => (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <TextField
                        id={`internships.${index}.organisation`} label="Organisation" value={item.organisation}
                        onChange={(value) => update({ organisation: value })}
                      />
                      <TextField
                        id={`internships.${index}.role`} label="Role" value={item.role}
                        onChange={(value) => update({ role: value })}
                      />
                      <YearField
                        id={`internships.${index}.startYear`} label="Start year" value={item.startYear}
                        onChange={(value) => update({ startYear: value })}
                      />
                      <YearField
                        id={`internships.${index}.endYear`} label="End year" value={item.endYear}
                        onChange={(value) => update({ endYear: value })}
                      />
                    </div>
                  )}
                />
              </section>

              {/* 4 — Awards and publications */}
              <section id="awards" className="card card-pad mt-6 scroll-mt-24">
                <h2 className="font-serif text-[24px]">Awards and publications</h2>
                <p className="mt-1 text-[13px] text-muted">Recognition and work you have put out into the world.</p>

                <RepeatableSection
                  heading="Awards" singular="award" addLabel="Add award"
                  items={form.awards}
                  onChange={(items) => setField("awards", items)}
                  createItem={blankAward}
                  renderItem={({ item, index, update }) => (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <TextField
                          id={`awards.${index}.title`} label="Award title" value={item.title}
                          onChange={(value) => update({ title: value })}
                        />
                        <TextField
                          id={`awards.${index}.awardedBy`} label="Awarded by" value={item.awardedBy}
                          onChange={(value) => update({ awardedBy: value })}
                        />
                        <YearField
                          id={`awards.${index}.year`} label="Year" value={item.year}
                          onChange={(value) => update({ year: value })}
                        />
                      </div>
                      <div className="mt-4">
                        <UploadField
                          id={`awards.${index}.imageUrl`} label="Award photo or certificate" value={item.imageUrl}
                          onChange={(value) => update({ imageUrl: value })} kind="award"
                          accept="image/jpeg,image/png,image/webp"
                          hint="Drag a photo here or browse. JPG or PNG, up to 5 MB."
                        />
                      </div>
                    </>
                  )}
                />

                <RepeatableSection
                  heading="Publications" singular="publication" addLabel="Add publication"
                  items={form.publications}
                  onChange={(items) => setField("publications", items)}
                  createItem={blankPublication}
                  renderItem={({ item, index, update }) => (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <TextField
                          id={`publications.${index}.title`} label="Title" value={item.title}
                          onChange={(value) => update({ title: value })}
                        />
                        <TextField
                          id={`publications.${index}.publisher`} label="Journal or publisher" value={item.publisher}
                          onChange={(value) => update({ publisher: value })}
                        />
                        <YearField
                          id={`publications.${index}.year`} label="Year" value={item.year}
                          onChange={(value) => update({ year: value })}
                        />
                      </div>
                      <div className="mt-4">
                        <UploadField
                          id={`publications.${index}.pdfUrl`} label="Publication PDF" value={item.pdfUrl}
                          onChange={(value) => update({ pdfUrl: value })} kind="publication"
                          accept="application/pdf"
                          hint="Upload the PDF (up to 10 MB). It will open in a viewer on your page."
                        />
                      </div>
                    </>
                  )}
                />

                <RepeatableSection
                  heading="Certificates" singular="certificate" addLabel="Add certificate"
                  items={form.certificates}
                  onChange={(items) => setField("certificates", items)}
                  createItem={blankCertificate}
                  renderItem={({ item, index, update }) => (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <TextField
                          id={`certificates.${index}.title`} label="Certificate title" value={item.title}
                          onChange={(value) => update({ title: value })}
                        />
                        <TextField
                          id={`certificates.${index}.issuer`} label="Issued by" value={item.issuer}
                          onChange={(value) => update({ issuer: value })}
                        />
                        <YearField
                          id={`certificates.${index}.year`} label="Year" value={item.year}
                          onChange={(value) => update({ year: value })}
                        />
                      </div>
                      <div className="mt-4">
                        <UploadField
                          id={`certificates.${index}.fileUrl`} label="Certificate file" value={item.fileUrl}
                          onChange={(value) => update({ fileUrl: value })} kind="certificate"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          hint="Upload an image or PDF, up to 10 MB."
                        />
                      </div>
                    </>
                  )}
                />
              </section>

              {/* 5 — Skills and interests */}
              <section id="skills" className="card card-pad mt-6 scroll-mt-24">
                <h2 className="font-serif text-[24px]">Skills and interests</h2>
                <p className="mt-1 text-[13px] text-muted">What you are known for, and what you love.</p>

                <RepeatableSection
                  heading="Skills" singular="skill" addLabel="Add skill"
                  items={form.skills}
                  onChange={(items) => setField("skills", items)}
                  createItem={blankSkill}
                  renderItem={({ item, index, update }) => (
                    <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                      <TextField
                        id={`skills.${index}.name`} label="Skill name" value={item.name}
                        onChange={(value) => update({ name: value })}
                        placeholder="e.g. Acting"
                      />
                      <Field id={`skills.${index}.proficiency`} label={`Proficiency: ${item.proficiency}%`}>
                        <div className="flex items-center gap-4">
                          <input
                            id={`skills.${index}.proficiency`}
                            type="range" min={0} max={100} step={5} value={item.proficiency}
                            className="w-full cursor-pointer"
                            style={{ accentColor: "#D2411E" }}
                            aria-label={`Proficiency for skill ${index + 1}`}
                            onChange={(event) => update({ proficiency: Number(event.target.value) })}
                          />
                          <span className="w-10 shrink-0 text-right text-[13px] font-semibold tabular-nums">
                            {item.proficiency}%
                          </span>
                        </div>
                      </Field>
                    </div>
                  )}
                />

                <TextField
                  id="hobbies" label="Hobbies and interests" value={hobbies}
                  onChange={(value) => {
                    setHobbies(value);
                    dirtyRef.current = true;
                    setErrors((previous) => (Object.keys(previous).length ? {} : previous));
                  }}
                  placeholder="Photography, hiking, vintage films"
                  hint="Separate each one with a comma."
                  className="mt-6"
                />
              </section>

              {/* 6 — Social and media */}
              <section id="social" className="card card-pad mt-6 scroll-mt-24">
                <h2 className="font-serif text-[24px]">Social and media</h2>
                <p className="mt-1 text-[13px] text-muted">Where readers can follow and see you in action.</p>
                <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
                  {socialPlatforms.map(([platform, label]) => (
                    <TextField
                      key={platform}
                      id={`social.${platform}`}
                      label={label}
                      type="url"
                      value={socialValue(platform)}
                      onChange={(value) => setSocial(platform, value)}
                      placeholder="https://"
                    />
                  ))}
                  <TextField
                    id="introVideo" label="Intro video (YouTube or Vimeo)" type="url" value={form.introVideo}
                    onChange={(value) => setField("introVideo", value)} error={err("introVideo")}
                    placeholder="https://youtube.com/watch?v=…"
                    className="sm:col-span-2"
                  />
                </div>
              </section>

              {/* 7 — Psychometric test (optional, never blocks biography submission) */}
              <section id="psychometric" className="card card-pad mt-6 scroll-mt-24">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-serif text-[24px]">Psychometric test</h2>
                    <p className="mt-1 text-[13px] text-muted">
                      Optional career-guidance assessment: 50 personality items and a 30-minute aptitude test.
                      Your results are private to you and the admin, and do not affect biography approval.
                    </p>
                    <p className="mt-2 text-[12px] font-medium text-ember">
                      {psychStatus === "submitted"
                        ? "Completed — view your results"
                        : psychStatus === "in_progress"
                          ? "In progress — resume where you left off"
                          : "Not started"}
                    </p>
                  </div>
                  <Link href="/dashboard/psychometric" className="btn btn-outline shrink-0">
                    {psychStatus === "submitted" ? "View results" : psychStatus === "in_progress" ? "Resume test" : "Open test"}
                  </Link>
                </div>
              </section>

              {/* Action bar */}
              <div className="mt-6 rounded-2xl bg-ink p-6 text-white md:p-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-[520px]">
                    <h2 className="font-serif text-[21px] text-white">Ready for review?</h2>
                    <p className="mt-2 text-[13px] leading-relaxed text-white/70">
                      An admin will review your biography before it goes live. You will get an email and an
                      in-app notice with the decision.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
                    <button
                      type="button"
                      onClick={() => { void handleSaveDraft(); }}
                      disabled={saveState === "saving" || submitting}
                      className="btn btn-outline"
                    >
                      {saveState === "saving" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
                      Save draft
                    </button>
                    <button type="submit" disabled={submitting} className="btn btn-primary">
                      {submitting ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                      {submitting ? "Submitting…" : "Submit for review"}
                    </button>
                  </div>
                </div>
                {saveState === "error" && (
                  <p className="mt-4 text-[12px] text-[#ffb9a6]">Autosave failed. Use “Save draft” to retry.</p>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
