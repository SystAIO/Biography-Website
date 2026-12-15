/** Shared zod schemas — every API input is parsed with these on the server. */
import { z } from "zod";

export const email = z.string().trim().toLowerCase().email();
export const password = z.string().min(8, "Password must be at least 8 characters.").max(128);

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(120),
    email,
    password,
    confirmPassword: z.string(),
    terms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms." }) }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
  remember: z.boolean().optional().default(false),
});

export const codeSchema = z.string().regex(/^\d{6}$/, "Enter the 6-digit code.");
export const verifySchema = z.object({ email, code: codeSchema });
export const emailOnlySchema = z.object({ email });
export const resendSchema = z.object({ email, purpose: z.enum(["VERIFY_EMAIL", "RESET_PASSWORD"]) });
export const resetSchema = z
  .object({ email, code: codeSchema, password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

const year = z
  .preprocess((v) => (v === "" ? null : v), z.union([z.number().int().min(1900).max(2100), z.string().regex(/^\d{4}$/).transform(Number)]).nullish());
const url = z.string().trim().url().or(z.literal(""));

export const educationSchema = z.object({
  id: z.string().optional(),
  institution: z.string().max(200).default(""),
  degree: z.string().max(200).default(""),
  startYear: year,
  endYear: year,
  note: z.string().max(500).default(""),
});
export const experienceSchema = z.object({
  id: z.string().optional(),
  organisation: z.string().max(200).default(""),
  role: z.string().max(200).default(""),
  startYear: year,
  endYear: year,
  present: z.boolean().optional().default(false),
  description: z.string().max(2000).default(""),
});
export const awardSchema = z.object({
  id: z.string().optional(),
  title: z.string().max(200).default(""),
  awardedBy: z.string().max(200).default(""),
  year: year,
  description: z.string().max(1000).default(""),
  imageUrl: z.string().default(""),
});
export const publicationSchema = z.object({
  id: z.string().optional(),
  title: z.string().max(200).default(""),
  publisher: z.string().max(200).default(""),
  year: year,
  description: z.string().max(1000).default(""),
  pdfUrl: z.string().default(""),
});
export const certificateSchema = z.object({
  id: z.string().optional(),
  title: z.string().max(200).default(""),
  issuer: z.string().max(200).default(""),
  year: year,
  fileUrl: z.string().default(""),
});
const skillKind = z.enum(["skill", "strength", "hobby"]);
export const skillSchema = z.object({
  id: z.string().optional(),
  name: z.string().max(120).default(""),
  proficiency: z.number().int().min(0).max(100).default(50),
  kind: skillKind.default("skill"),
});
export const socialSchema = z.object({
  id: z.string().optional(),
  platform: z.enum(["instagram", "x", "linkedin", "facebook", "youtube", "website"]),
  url,
});

export const biographySchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").max(150),
  tagline: z.string().trim().max(200).default(""),
  categoryId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
  dateOfBirth: z.preprocess(
    (v) => (v === "" ? null : v),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
  ),
  birthplace: z.string().max(200).default(""),
  city: z.string().max(120).default(""),
  country: z.string().max(120).default(""),
  gender: z.string().max(60).default(""),
  languages: z.string().max(200).default(""),
  profilePhoto: z.string().default(""),
  shortBio: z.string().max(150, "Short bio must be 150 characters or fewer.").default(""),
  earlyLife: z.string().max(20000).default(""),
  lifeStory: z.string().max(20000).default(""),
  introVideo: z.preprocess((v) => (v == null ? "" : v), url),
  contactEmail: z.string().max(200).default(""),
  contactPhone: z.string().max(60).default(""),
  references: z.string().max(5000).default(""),
  education: z.array(educationSchema).default([]),
  experiences: z.array(experienceSchema).default([]),
  internships: z.array(experienceSchema).default([]),
  awards: z.array(awardSchema).default([]),
  publications: z.array(publicationSchema).default([]),
  certificates: z.array(certificateSchema).default([]),
  skills: z.array(skillSchema).default([]),
  socialLinks: z.array(socialSchema).default([]),
});

/** Submit requires the fields that make a biography reviewable. */
export const submitSchema = biographySchema.superRefine((v, ctx) => {
  if (!v.shortBio.trim()) ctx.addIssue({ code: "custom", path: ["shortBio"], message: "Add a short bio before submitting." });
  if (!v.categoryId) ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Choose a category." });
});

export const decisionSchema = z.object({
  decision: z.enum(["APPROVE", "CHANGES", "REJECT"]),
  note: z.string().trim().max(2000).default(""),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  description: z.string().max(500).default(""),
  isVisible: z.boolean().default(true),
  displayOrder: z.number().int().default(0),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
