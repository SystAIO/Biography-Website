export type Role = "USER" | "ADMIN";
export type Status = "DRAFT" | "PENDING" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

export type User = { id: string; name: string; email: string; role: Role };

export type Category = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isVisible?: boolean;
  displayOrder?: number;
  biographyCount?: number;
};

export type CelebrityCard = {
  id: string;
  slug: string;
  fullName: string;
  tagline: string;
  shortBio?: string;
  profilePhoto?: string;
  city?: string;
  views?: number;
  publishedAt?: string;
  category: { name: string; slug: string } | null;
};

export type Education = { id?: string; institution: string; degree: string; startYear: number | null; endYear: number | null; note: string };
export type Experience = { id?: string; organisation: string; role: string; startYear: number | null; endYear: number | null; present: boolean; description: string };
export type Award = { id?: string; title: string; awardedBy: string; year: number | null; description: string; imageUrl: string };
export type Publication = { id?: string; title: string; publisher: string; year: number | null; description: string; pdfUrl: string };
export type Certificate = { id?: string; title: string; issuer: string; year: number | null; fileUrl: string };
export type Skill = { id?: string; name: string; proficiency: number; kind: "skill" | "strength" | "hobby" };
export type SocialLink = { id?: string; platform: string; url: string };

export type Biography = {
  id: string;
  slug: string;
  status: Status;
  userId?: string;
  categoryId?: string | null;
  fullName: string;
  tagline: string;
  shortBio: string;
  earlyLife: string;
  lifeStory: string;
  dateOfBirth: string | null;
  birthplace: string;
  city: string;
  country: string;
  gender: string;
  languages: string;
  profilePhoto: string;
  introVideo: string;
  contactEmail?: string;
  contactPhone?: string;
  references?: string;
  adminNote?: string | null;
  submittedAt?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
  views?: number;
  category: { name: string; slug: string } | null;
  submitter?: { name: string; email: string };
  education: Education[];
  experiences: Experience[];
  internships: Experience[];
  awards: Award[];
  publications: Publication[];
  certificates: Certificate[];
  skills: Skill[];
  socialLinks: SocialLink[];
};

export type BiographyFormData = Omit<Biography, "id" | "slug" | "status" | "category" | "submitter" | "views" | "publishedAt"> & {
  categoryId: string | null;
};

export type EmptyFormData = {
  fullName: string; tagline: string; categoryId: string; dateOfBirth: string;
  birthplace: string; city: string; country: string; gender: string; languages: string;
  profilePhoto: string; shortBio: string; earlyLife: string; lifeStory: string;
  introVideo: string; contactEmail: string; contactPhone: string; references: string;
  education: Education[]; experiences: Experience[]; internships: Experience[];
  awards: Award[]; publications: Publication[]; certificates: Certificate[];
  skills: Skill[]; socialLinks: SocialLink[];
};
