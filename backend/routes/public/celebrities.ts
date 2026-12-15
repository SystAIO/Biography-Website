import { Router } from "express";
import { all, one, camelAll } from "../../lib/db";

const router = Router();

const SORTS: Record<string, string> = {
  newest: "b.published_at DESC NULLS LAST, b.created_at DESC",
  oldest: "b.published_at ASC NULLS LAST",
  az: "b.full_name ASC",
  views: "b.views DESC, b.published_at DESC",
};

function cardSql(extraWhere: string) {
  return {
    from: `FROM biographies b
           LEFT JOIN categories c ON c.id=b.category_id
           WHERE b.status='APPROVED' ${extraWhere}`,
    select: `SELECT b.id, b.slug, b.full_name, b.tagline, b.short_bio, b.profile_photo,
                    b.city, b.views, b.published_at, c.name AS category_name, c.slug AS category_slug`,
  };
}

function shape(row: any) {
  return {
    id: row.id,
    slug: row.slug,
    fullName: row.full_name,
    tagline: row.tagline,
    shortBio: row.short_bio,
    profilePhoto: row.profile_photo,
    city: row.city,
    views: row.views,
    publishedAt: row.published_at,
    category: row.category_name ? { name: row.category_name, slug: row.category_slug } : null,
  };
}

router.get("/featured", async (_req, res) => {
  try {
    const { select, from } = cardSql("");
    const rows = await all(`${select} ${from} ORDER BY b.views DESC, b.published_at DESC LIMIT 4`);
    res.json({ items: rows.map(shape) });
  } catch (error) {
    console.error("Featured error:", error);
    res.status(500).json({ error: "Could not load featured biographies." });
  }
});

router.get("/", async (req, res) => {
  try {
    const category = String(req.query.category || "").trim();
    const q = String(req.query.q || "").trim();
    const sort = SORTS[String(req.query.sort || "newest")] ? String(req.query.sort || "newest") : "newest";
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = 12;
    const conditions: string[] = [];
    const params: any[] = [];
    if (category) {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      const p = `$${params.length}`;
      conditions.push(`(b.full_name ILIKE ${p} OR b.tagline ILIKE ${p} OR b.city ILIKE ${p} OR b.short_bio ILIKE ${p})`);
    }
    const where = conditions.length ? ` AND ${conditions.join(" AND ")}` : "";
    const { select, from } = cardSql(where);

    const countRow = await one<{ n: number }>(`SELECT COUNT(*)::int AS n ${from}`, params);
    const total = countRow?.n ?? 0;
    const rows = await all(
      `${select} ${from} ORDER BY ${SORTS[sort]} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
      params
    );
    res.json({
      items: rows.map(shape),
      total,
      pages: Math.ceil(total / perPage),
      page,
    });
  } catch (error) {
    console.error("Browse error:", error);
    res.status(500).json({ error: "Could not load biographies." });
  }
});

export default router;
