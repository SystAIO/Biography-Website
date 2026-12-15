import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { categorySchema } from "../../lib/validate";
import { requireAdmin } from "../../lib/auth";
import { all, one, query, withTransaction } from "../../lib/db";
import { slugify } from "../../lib/biography";

const router = Router();
router.use(requireAdmin);

async function list(res: any) {
  const rows = await all(
    `SELECT c.*, COUNT(b.id)::int AS biography_count
       FROM categories c LEFT JOIN biographies b ON b.category_id=c.id
      GROUP BY c.id ORDER BY c.display_order, c.name`
  );
  res.json({
    categories: rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      isVisible: r.is_visible,
      displayOrder: r.display_order,
      biographyCount: r.biography_count,
    })),
  });
}

router.get("/", asyncHandler(async (_req, res) => list(res)));

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(categorySchema, req, res);
    if (!body) return;
    let slug = body.slug || slugify(body.name);
    let n = 2;
    while (await one("SELECT id FROM categories WHERE slug=$1", [slug])) slug = `${body.slug || slugify(body.name)}-${n++}`;
    await query(
      `INSERT INTO categories (name, slug, description, is_visible, display_order)
       VALUES ($1,$2,$3,$4,$5)`,
      [body.name, slug, body.description, body.isVisible, body.displayOrder]
    );
    await list(res);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = parseBody(categorySchema, req, res);
    if (!body) return;
    const exists = await one<any>("SELECT id, slug FROM categories WHERE id=$1", [req.params.id]);
    if (!exists) return res.status(404).json({ error: "Category not found." });
    const taken = await one<any>("SELECT id FROM categories WHERE slug=$1 AND id<>$2", [body.slug, req.params.id]);
    if (taken) return res.status(400).json({ error: "That slug is already in use." });
    await query(
      `UPDATE categories SET name=$2, slug=$3, description=$4, is_visible=$5, display_order=$6
       WHERE id=$1`,
      [req.params.id, body.name, body.slug, body.description, body.isVisible, body.displayOrder]
    );
    await list(res);
  })
);

router.post(
  "/:id/toggle",
  asyncHandler(async (req, res) => {
    await query("UPDATE categories SET is_visible=NOT is_visible WHERE id=$1", [req.params.id]);
    await list(res);
  })
);

router.post(
  "/reorder",
  asyncHandler(async (req, res) => {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    await withTransaction(async (client) => {
      for (const [i, id] of ids.entries()) {
        await client.query("UPDATE categories SET display_order=$2 WHERE id=$1", [id, i + 1]);
      }
    });
    await list(res);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const target = String(req.body?.targetCategoryId || "");
    const count = await one<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM biographies WHERE category_id=$1",
      [req.params.id]
    );
    if ((count?.n ?? 0) > 0 && !target) {
      return res.status(400).json({
        error: "Move this category's biographies to another category before deleting it.",
        needsMove: true,
      });
    }
    await withTransaction(async (client) => {
      if (target) {
        await client.query("UPDATE biographies SET category_id=$2 WHERE category_id=$1", [req.params.id, target]);
      }
      await client.query("DELETE FROM categories WHERE id=$1", [req.params.id]);
    });
    await list(res);
  })
);

export default router;
