import { Router } from "express";
import { one } from "../../lib/db";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const published = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM biographies WHERE status='APPROVED'");
    const active = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM categories WHERE is_visible=true");
    res.json({
      published: published?.n ?? 0,
      categories: active?.n ?? 0,
      approvedPercent: 100,
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ error: "Could not load statistics." });
  }
});

export default router;
