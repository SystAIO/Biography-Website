import { Router } from "express";
import { requireAdmin } from "../../lib/auth";
import { all } from "../../lib/db";

const router = Router();
router.use(requireAdmin);

router.get("/", async (_req, res) => {
  try {
    const rows = await all(
      `SELECT u.id, u.name, u.email, u.role, u.email_verified, u.created_at,
              COUNT(b.id)::int AS biography_count
         FROM users u LEFT JOIN biographies b ON b.user_id=u.id
        GROUP BY u.id ORDER BY u.created_at DESC LIMIT 200`
    );
    res.json({
      users: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        emailVerified: r.email_verified,
        createdAt: r.created_at,
        biographyCount: r.biography_count,
      })),
    });
  } catch (error) {
    console.error("Admin users error:", error);
    res.status(500).json({ error: "Could not load users." });
  }
});

export default router;
