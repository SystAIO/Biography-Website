import { Router } from "express";
import { requireAdmin } from "../../lib/auth";
import { all, one } from "../../lib/db";

const router = Router();
router.use(requireAdmin);

router.get("/", async (req, res) => {
  try {
    const status = String(req.query.status || "");
    const q = String(req.query.q || "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = 20;
    const params: any[] = [];
    const conditions: string[] = [];
    if (status) {
      params.push(status);
      conditions.push(`b.status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      const p = `$${params.length}`;
      conditions.push(`(b.full_name ILIKE ${p} OR b.tagline ILIKE ${p} OR u.email ILIKE ${p})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const from = `FROM biographies b
                  LEFT JOIN categories c ON c.id=b.category_id
                  LEFT JOIN users u ON u.id=b.user_id ${where}`;
    const count = await one<{ n: number }>(`SELECT COUNT(*)::int AS n ${from}`, params);
    const rows = await all(
      `SELECT b.id, b.slug, b.full_name, b.tagline, b.status, b.submitted_at, b.updated_at,
              c.name AS category_name, u.name AS submitter_name, u.email AS submitter_email
         ${from} ORDER BY b.submitted_at DESC NULLS LAST LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
      params
    );
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        fullName: r.full_name,
        tagline: r.tagline,
        status: r.status,
        submittedAt: r.submitted_at,
        updatedAt: r.updated_at,
        category: r.category_name ? { name: r.category_name } : null,
        submitter: { name: r.submitter_name, email: r.submitter_email },
      })),
      total: count?.n ?? 0,
      pages: Math.ceil((count?.n ?? 0) / perPage),
      page,
    });
  } catch (error) {
    console.error("Admin list error:", error);
    res.status(500).json({ error: "Could not load biographies." });
  }
});

export default router;
