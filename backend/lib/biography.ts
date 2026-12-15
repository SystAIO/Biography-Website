/**
 * Biography persistence helpers. The form sends one object containing every
 * section; a transaction replaces all child rows so autosave stays atomic.
 */
import { PoolClient } from "pg";
import { all, one, query, withTransaction, camel } from "./db";

export const STATUSES = ["DRAFT", "PENDING", "APPROVED", "CHANGES_REQUESTED", "REJECTED"] as const;
export type Status = (typeof STATUSES)[number];

const ALLOWED: Record<Status, Status[]> = {
  DRAFT: ["PENDING"],
  PENDING: ["APPROVED", "CHANGES_REQUESTED", "REJECTED"],
  CHANGES_REQUESTED: ["PENDING"],
  REJECTED: ["PENDING"],
  APPROVED: ["PENDING"],
};

export function canTransition(from: Status, to: Status): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "biography";
}

/** Unique slug with a numeric suffix on collision. Never regenerated once set. */
export async function uniqueSlug(name: string, excludeId?: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;
  for (;;) {
    const row = await one<{ id: string }>(
      "SELECT id FROM biographies WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2)",
      [candidate, excludeId || null]
    );
    if (!row) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

type DbClient = PoolClient | null;

async function run(sql: string, params: any[], client: DbClient) {
  return client ? client.query(sql, params) : query(sql, params);
}

async function rows(sql: string, params: any[], client: DbClient): Promise<any[]> {
  return (await run(sql, params, client)).rows;
}

export type BiographyInput = ReturnType<typeof normalizeInput>;

function normalizeInput(body: any) {
  const clean = (v: any) => (v === "" || v === undefined ? null : v);
  const num = (v: any) => (v === "" || v === null || v === undefined ? null : Number(v));
  return {
    fullName: body.fullName,
    tagline: body.tagline || "",
    categoryId: body.categoryId || null,
    dateOfBirth: clean(body.dateOfBirth),
    birthplace: body.birthplace || "",
    city: body.city || "",
    country: body.country || "",
    gender: body.gender || "",
    languages: body.languages || "",
    profilePhoto: body.profilePhoto || "",
    shortBio: body.shortBio || "",
    earlyLife: body.earlyLife || "",
    lifeStory: body.lifeStory || "",
    introVideo: body.introVideo || "",
    contactEmail: body.contactEmail || "",
    contactPhone: body.contactPhone || "",
    references: body.references || "",
    education: (body.education || []).map((e: any) => ({
      institution: e.institution || "", degree: e.degree || "",
      startYear: num(e.startYear), endYear: num(e.endYear), note: e.note || "",
    })),
    experiences: (body.experiences || []).map((e: any) => ({
      organisation: e.organisation || "", role: e.role || "",
      startYear: num(e.startYear), endYear: num(e.endYear),
      present: Boolean(e.present), description: e.description || "",
    })),
    internships: (body.internships || []).map((e: any) => ({
      organisation: e.organisation || "", role: e.role || "",
      startYear: num(e.startYear), endYear: num(e.endYear),
      present: Boolean(e.present), description: e.description || "",
    })),
    awards: (body.awards || []).map((a: any) => ({
      title: a.title || "", awardedBy: a.awardedBy || "",
      year: num(a.year), description: a.description || "",
      imageUrl: a.imageUrl || "",
    })),
    publications: (body.publications || []).map((p: any) => ({
      title: p.title || "", publisher: p.publisher || "",
      year: num(p.year), description: p.description || "",
      pdfUrl: p.pdfUrl || "",
    })),
    certificates: (body.certificates || []).map((c: any) => ({
      title: c.title || "", issuer: c.issuer || "",
      year: num(c.year), fileUrl: c.fileUrl || "",
    })),
    skills: (body.skills || []).map((s: any) => ({
      name: s.name || "", proficiency: Number(s.proficiency) || 0,
      kind: ["skill", "strength", "hobby"].includes(s.kind) ? s.kind : "skill",
    })),
    socialLinks: (body.socialLinks || []).filter((s: any) => s.url).map((s: any) => ({
      platform: s.platform, url: s.url,
    })),
  };
}

/** Insert all child rows in order. */
async function insertChildren(id: string, data: BiographyInput, client: PoolClient) {
  const pos = (i: number) => i + 1;
  for (const [i, e] of data.education.entries()) {
    await client.query(
      `INSERT INTO education (biography_id, institution, degree, start_year, end_year, note, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, e.institution, e.degree, e.startYear, e.endYear, e.note, pos(i)]
    );
  }
  for (const table of ["experiences", "internships"]) {
    for (const [i, e] of (data as any)[table].entries()) {
      await client.query(
        `INSERT INTO ${table} (biography_id, organisation, role, start_year, end_year, present, description, position)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [id, e.organisation, e.role, e.startYear, e.endYear, e.present, e.description, pos(i)]
      );
    }
  }
  for (const [i, a] of data.awards.entries()) {
    await client.query(
      `INSERT INTO awards (biography_id, title, awarded_by, year, description, image_url, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, a.title, a.awardedBy, a.year, a.description, a.imageUrl, pos(i)]
    );
  }
  for (const [i, p] of data.publications.entries()) {
    await client.query(
      `INSERT INTO publications (biography_id, title, publisher, year, description, pdf_url, position)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, p.title, p.publisher, p.year, p.description, p.pdfUrl, pos(i)]
    );
  }
  for (const [i, c] of data.certificates.entries()) {
    await client.query(
      `INSERT INTO certificates (biography_id, title, issuer, year, file_url, position)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, c.title, c.issuer, c.year, c.fileUrl, pos(i)]
    );
  }
  for (const [i, s] of data.skills.entries()) {
    await client.query(
      `INSERT INTO skills (biography_id, name, proficiency, kind, position)
       VALUES ($1,$2,$3,$4,$5)`,
      [id, s.name, s.proficiency, s.kind, pos(i)]
    );
  }
  for (const [i, s] of data.socialLinks.entries()) {
    await client.query(
      `INSERT INTO social_links (biography_id, platform, url, position)
       VALUES ($1,$2,$3,$4)`,
      [id, s.platform, s.url, pos(i)]
    );
  }
}

const CHILD_TABLES = [
  "education", "experiences", "internships", "awards",
  "publications", "certificates", "skills", "social_links",
];

export async function createBiography(userId: string, body: any): Promise<string> {
  const data = normalizeInput(body);
  return withTransaction(async (client) => {
    const slug = await uniqueSlug(data.fullName || "untitled-draft");
    const result = await client.query(
      `INSERT INTO biographies (user_id, category_id, slug, status, full_name, tagline,
         short_bio, early_life, life_story, date_of_birth, birthplace, city, country, gender,
         languages, profile_photo, intro_video, contact_email, contact_phone, "references")
       VALUES ($1,$2,$3,'DRAFT',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING id`,
      [
        userId, data.categoryId, slug, data.fullName || "", data.tagline, data.shortBio,
        data.earlyLife, data.lifeStory, data.dateOfBirth, data.birthplace, data.city,
        data.country, data.gender, data.languages, data.profilePhoto, data.introVideo,
        data.contactEmail, data.contactPhone, data.references,
      ]
    );
    const id = result.rows[0].id;
    await insertChildren(id, data, client);
    return id;
  });
}

/** Full replace of scalar + child fields for autosave/edit. Status untouched. */
export async function updateBiography(id: string, body: any): Promise<void> {
  const data = normalizeInput(body);
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE biographies SET category_id=$2, full_name=$3, tagline=$4, short_bio=$5,
         early_life=$6, life_story=$7, date_of_birth=$8, birthplace=$9, city=$10,
         country=$11, gender=$12, languages=$13, profile_photo=$14, intro_video=$15,
         contact_email=$16, contact_phone=$17, "references"=$18, updated_at=now()
       WHERE id=$1`,
      [
        id, data.categoryId, data.fullName, data.tagline, data.shortBio, data.earlyLife,
        data.lifeStory, data.dateOfBirth, data.birthplace, data.city, data.country,
        data.gender, data.languages, data.profilePhoto, data.introVideo,
        data.contactEmail, data.contactPhone, data.references,
      ]
    );
    for (const table of CHILD_TABLES) {
      await client.query(`DELETE FROM ${table} WHERE biography_id = $1`, [id]);
    }
    await insertChildren(id, data, client);
  });
}

/** Assemble the full biography object (camelCase) including all sections. */
export async function loadBiography(id: string, client?: PoolClient): Promise<any | null> {
  const dbClient = client || null;
  const row = await one<any>(
    `SELECT b.*, c.name AS category_name, c.slug AS category_slug,
            u.name AS submitter_name, u.email AS submitter_email
       FROM biographies b
       LEFT JOIN categories c ON c.id = b.category_id
       LEFT JOIN users u ON u.id = b.user_id
      WHERE b.id = $1`,
    [id]
  );
  if (!row) return null;
  const result: any = camel(row);
  result.category = row.category_name
    ? { name: row.category_name, slug: row.category_slug }
    : null;
  result.submitter = { name: row.submitter_name, email: row.submitter_email };
  delete result.categoryName;
  delete result.categorySlug;
  delete result.submitterName;
  delete result.submitterEmail;

  const childQueries: [string, string][] = [
    ["education", "SELECT * FROM education WHERE biography_id=$1 ORDER BY position, created_at"],
    ["experiences", "SELECT * FROM experiences WHERE biography_id=$1 ORDER BY position, created_at"],
    ["internships", "SELECT * FROM internships WHERE biography_id=$1 ORDER BY position, created_at"],
    ["awards", "SELECT * FROM awards WHERE biography_id=$1 ORDER BY position, created_at"],
    ["publications", "SELECT * FROM publications WHERE biography_id=$1 ORDER BY position, created_at"],
    ["certificates", "SELECT * FROM certificates WHERE biography_id=$1 ORDER BY position, created_at"],
    ["skills", "SELECT * FROM skills WHERE biography_id=$1 ORDER BY position, created_at"],
    ["socialLinks", "SELECT * FROM social_links WHERE biography_id=$1 ORDER BY position, created_at"],
  ];
  for (const [key, sql] of childQueries) {
    const childRows = await rows(sql, [id], dbClient);
    result[key] = childRows.map((r) => {
      const item = camel(r);
      delete item.biographyId;
      return item;
    });
  }
  return result;
}

/**
 * Public payload: use the last approved snapshot when an approved biography is
 * being edited (status returns to PENDING) so the live page keeps old content.
 */
export function publicPayload(full: any): any {
  const live = full.status === "APPROVED" ? null : full.liveData;
  const source = live || full;
  return {
    id: full.id,
    slug: full.slug,
    status: full.status,
    publishedAt: full.publishedAt,
    views: full.views,
    category: full.category,
    fullName: source.fullName,
    tagline: source.tagline,
    shortBio: source.shortBio,
    earlyLife: source.earlyLife,
    lifeStory: source.lifeStory,
    dateOfBirth: source.dateOfBirth,
    birthplace: source.birthplace,
    city: source.city,
    country: source.country,
    gender: source.gender,
    languages: source.languages,
    profilePhoto: source.profilePhoto,
    introVideo: source.introVideo,
    education: source.education,
    experiences: source.experiences,
    internships: source.internships,
    awards: source.awards,
    publications: source.publications,
    certificates: source.certificates,
    skills: source.skills,
    socialLinks: source.socialLinks,
  };
}
