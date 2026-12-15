import { Router } from "express";
import { one, query } from "../../lib/db";

const router = Router();

/** Count one view per visitor per day, without blocking the page render. */
router.post("/:slug/view", async (req, res) => {
  try {
    const slug = String(req.params.slug);
    const key = String(req.body?.visitorKey || "").slice(0, 80);
    if (!key) return res.json({ ok: true });
    const bio = await one<{ id: string }>("SELECT id FROM biographies WHERE slug=$1 AND status='APPROVED'", [slug]);
    if (!bio) return res.json({ ok: true });
    const inserted = await query(
      `INSERT INTO biography_views (biography_id, visitor_key, view_date)
       VALUES ($1,$2,CURRENT_DATE) ON CONFLICT DO NOTHING`,
      [bio.id, key]
    );
    if (inserted.rowCount) {
      await query("UPDATE biographies SET views=views+1 WHERE id=$1", [bio.id]);
    }
    res.json({ ok: true });
  } catch (error) {
    console.error("View count error:", error);
    res.json({ ok: true });
  }
});

export default router;
