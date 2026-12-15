import { Router } from "express";
import { all } from "../../lib/db";
import { camelAll } from "../../lib/db";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const includeHidden = req.query.all === "1";
    const rows = await all(
      `SELECT c.id, c.name, c.slug, c.description, c.is_visible, c.display_order,
              COUNT(b.id) FILTER (WHERE b.status='APPROVED')::int AS biography_count
         FROM categories c
         LEFT JOIN biographies b ON b.category_id = c.id
        ${includeHidden ? "" : "WHERE c.is_visible=true"}
        GROUP BY c.id ORDER BY c.display_order, c.name`
    );
    res.json({ categories: camelAll(rows) });
  } catch (error) {
    console.error("Categories error:", error);
    res.status(500).json({ error: "Could not load categories." });
  }
});

export default router;
