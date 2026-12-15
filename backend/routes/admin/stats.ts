import { Router } from "express";
import { requireAdmin } from "../../lib/auth";
import { all, one, camelAll } from "../../lib/db";

const router = Router();
router.use(requireAdmin);

router.get("/", async (_req, res) => {
  try {
    const counts = await one<any>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status='PENDING')::int AS pending,
              COUNT(*) FILTER (WHERE status='APPROVED')::int AS approved,
              COUNT(*) FILTER (WHERE status='REJECTED')::int AS rejected,
              COUNT(*) FILTER (WHERE status='PENDING' AND submitted_at < now() - interval '2 days')::int AS waiting
         FROM biographies`
    );
    const users = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM users WHERE role='USER'");
    const queue = camelAll(
      await all(
        `SELECT b.id, b.full_name, b.tagline, b.submitted_at, c.name AS category_name,
                u.name AS submitter_name
           FROM biographies b
           LEFT JOIN categories c ON c.id=b.category_id
           LEFT JOIN users u ON u.id=b.user_id
          WHERE b.status='PENDING' ORDER BY b.submitted_at ASC NULLS LAST LIMIT 10`
      )
    );
    const byCategory = camelAll(
      await all(
        `SELECT c.name, COUNT(b.id)::int AS count
           FROM categories c LEFT JOIN biographies b ON b.category_id=c.id
          GROUP BY c.id ORDER BY c.display_order`
      )
    );
    res.json({
      counts: {
        total: counts?.total ?? 0,
        pending: counts?.pending ?? 0,
        approved: counts?.approved ?? 0,
        rejected: counts?.rejected ?? 0,
        users: users?.n ?? 0,
        waiting: counts?.waiting ?? 0,
      },
      queue: queue.map((q: any) => ({
        ...q,
        category: q.categoryName ? { name: q.categoryName } : null,
        submitter: { name: q.submitterName },
      })),
      byCategory,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({ error: "Could not load dashboard." });
  }
});

export default router;
