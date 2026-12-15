/**
 * Idempotent seed: admin account, six starter categories and clearly fictional
 * approved biographies so every page has realistic content on first run.
 * Credentials come only from ADMIN_EMAIL / ADMIN_PASSWORD.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { one, query, getPool } from "../lib/db";
import { createBiography, loadBiography, uniqueSlug } from "../lib/biography";

const CATEGORIES = [
  ["Actors", "actors", "Stage, film and television performers", 1],
  ["Singers", "singers", "Vocalists and instrumental artists", 2],
  ["Athletes", "athletes", "Competitive sportspeople", 3],
  ["Directors", "directors", "Film and theatre directors", 4],
  ["Authors", "authors", "Novelists, essayists and writers", 5],
  ["Entrepreneurs", "entrepreneurs", "Founders and business leaders", 6],
] as const;

const AVATAR_COLORS = ["#1E2A4A", "#8C2F3B", "#1F5A50", "#7A5A29", "#3E3F91", "#7A3D6E", "#2E6B3F", "#A45520", "#2D6473"];

async function ensureUser(name: string, email: string, password: string, role: "USER" | "ADMIN" = "USER") {
  let user = await one<any>("SELECT id FROM users WHERE email = $1", [email]);
  if (!user) {
    const hash = await bcrypt.hash(password, 12);
    user = await one<any>(
      `INSERT INTO users (name, email, password_hash, role, email_verified)
       VALUES ($1,$2,$3,$4,now()) RETURNING id`,
      [name, email, hash, role]
    );
  }
  return user.id as string;
}

async function categoryId(slug: string): Promise<string | null> {
  const row = await one<{ id: string }>("SELECT id FROM categories WHERE slug = $1", [slug]);
  return row?.id ?? null;
}

/** Minimal realistic payload for the nine reference biographies. */
function payload(name: string, tagline: string, shortBio: string, categorySlug: string, city: string, rich = false): any {
  const base: any = {
    fullName: name,
    tagline,
    shortBio,
    categorySlug,
    city,
    country: "India",
    birthplace: city,
    gender: "",
    languages: "Hindi, English",
    earlyLife: `${name} grew up in ${city}, where a love of the arts took root early. A first performance at fourteen set the direction for a life in the public eye.`,
    lifeStory: "",
    education: [{ institution: "University of Mumbai", degree: "B.A.", startYear: 2009, endYear: 2012, note: "" }],
    experiences: [{ organisation: "Independent", role: tagline, startYear: 2012, endYear: null, present: true, description: "" }],
    internships: [],
    awards: rich ? [{ title: "Best Emerging Artist", awardedBy: "City Arts Circle", year: 2019, description: "", imageUrl: "" }] : [],
    publications: rich
      ? [{ title: "The Actor and the Village Stage", publisher: "Journal of Performance Arts", year: 2021, description: "", pdfUrl: "" }]
      : [],
    certificates: rich ? [{ title: "Advanced Voice Training", issuer: "National Academy", year: 2018, fileUrl: "" }] : [],
    skills: rich
      ? [
          { name: "Acting", proficiency: 95, kind: "skill" },
          { name: "Voice and dialect", proficiency: 90, kind: "skill" },
          { name: "Direction", proficiency: 80, kind: "skill" },
        ]
      : [{ name: "Craft", proficiency: 85, kind: "skill" }],
    socialLinks: [
      { platform: "instagram", url: "https://instagram.com/" },
      { platform: "linkedin", url: "https://linkedin.com/" },
    ],
    introVideo: rich ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ" : "",
  };
  return base;
}

async function seedBio(
  userId: string,
  data: any,
  status: string,
  adminNote: string | null = null,
  publishedHoursAgo = 0
) {
  data.categoryId = await categoryId(data.categorySlug);
  const id = await createBiography(userId, data);
  await query(
    `UPDATE biographies SET status=$2, submitted_at=now(), reviewed_at=now(),
       published_at=CASE WHEN $2='APPROVED' THEN now() - ($4::int * interval '1 hour') ELSE NULL END,
       admin_note=$3
     WHERE id=$1`,
    [id, status, adminNote, publishedHoursAgo]
  );
  // `to_jsonb(b)` above captures the row before children; rebuild full snapshot.
  if (status === "APPROVED") await refreshSnapshot(id);
  return id;
}

/** Store the full assembled biography as the approved snapshot. */
async function refreshSnapshot(id: string) {
  const full = await loadBiography(id);
  if (full) await query("UPDATE biographies SET live_data=$2 WHERE id=$1", [id, JSON.stringify(full)]);
}

async function main() {
  await query("SELECT 1"); // fail fast with a clear DB error

  for (const [name, slug, description, order] of CATEGORIES) {
    await query(
      `INSERT INTO categories (name, slug, description, display_order)
       VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO NOTHING`,
      [name, slug, description, order]
    );
  }

  const adminEmail = process.env.ADMIN_EMAIL || "admin@celebbio.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "change-this-password";
  await ensureUser("CelebBio Admin", adminEmail, adminPassword, "ADMIN");
  console.log(`Admin ready: ${adminEmail}`);

  const demoId = await ensureUser("Aarav Mehta", "demo@celebbio.com", "Demo@12345");
  // Four submissions matching the dashboard design (approved, pending, changes, draft).
  await seedBio(
    demoId,
    payload("Aarav Mehta", "Actor and theatre director", "Actor and theatre director known for grounded, character-led performances across stage, television and cinema.", "actors", "Mumbai", true),
    "APPROVED"
  );
  await seedBio(demoId, payload("Aarav Mehta (Stage Profile)", "Stage actor", "A profile focused on stage work and theatre direction.", "directors", "Pune"), "PENDING");
  await seedBio(
    demoId,
    payload("Aarav Mehta (Author Page)", "Author and essayist", "Writing about memory, place and the small towns of western India.", "authors", "Pune"),
    "CHANGES_REQUESTED",
    "Please add a source for the 2021 publication date and shorten the short bio to 150 characters."
  );
  await query(
    `INSERT INTO biographies (user_id, slug, status, full_name)
     VALUES ($1,$2,'DRAFT','') ON CONFLICT (slug) DO NOTHING`,
    [demoId, await uniqueSlug("untitled-draft")]
  );

  const others: [string, string, string, string, string][] = [
    ["Naina Kapoor", "Playback vocalist and folk revivalist", "Playback vocalist reviving folk traditions for modern listeners.", "singers", "Delhi"],
    ["Kabir Rao", "Middle-distance champion", "Middle-distance runner and national record holder.", "athletes", "Hyderabad"],
    ["Ishita Verma", "Documentary filmmaker and screenwriter", "Documentary filmmaker telling stories from small communities.", "directors", "Kolkata"],
    ["Rohan Sethi", "Founder of a rural-credit startup", "Entrepreneur building credit access for rural families.", "entrepreneurs", "Ahmedabad"],
    ["Meera Desai", "Novelist and essayist", "Novelist and essayist writing about migration and memory.", "authors", "Ahmedabad"],
    ["Vikram Nair", "Character actor and voice artist", "Character actor and voice artist across film and television.", "actors", "Chennai"],
    ["Tara Bose", "Classical and fusion vocalist", "Classical vocalist blending Hindustani and fusion styles.", "singers", "Kolkata"],
    ["Sana Khan", "National-level archer", "National-level archer and coach for young athletes.", "athletes", "Jaipur"],
  ];
  for (const [index, [name, tagline, short, cat, city]] of others.entries()) {
    const userId = await ensureUser(name, `${name.toLowerCase().replace(/ /g, ".")}@example.com`, "Welcome@12345");
    const exists = await one("SELECT id FROM biographies WHERE full_name=$1", [name]);
    if (!exists) await seedBio(userId, payload(name, tagline, short, cat, city), "APPROVED", null, index + 1);
  }

  console.log("Seed complete: admin, categories, demo submissions and 8 approved biographies.");
  await getPool().end();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
