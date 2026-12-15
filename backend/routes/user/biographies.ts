import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { biographySchema } from "../../lib/validate";
import { requireAuth } from "../../lib/auth";
import { all, one, camelAll } from "../../lib/db";
import { createBiography } from "../../lib/biography";

const router = Router();

router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const rows = await all(
      `SELECT b.id, b.slug, b.status, b.full_name, b.tagline, b.short_bio, b.submitted_at,
              b.admin_note, b.updated_at, c.name AS category_name
         FROM biographies b LEFT JOIN categories c ON c.id=b.category_id
        WHERE b.user_id=$1 ORDER BY b.updated_at DESC`,
      [userId]
    );
    const counts = await one<any>(
      `SELECT
         COUNT(*) FILTER (WHERE status='DRAFT')::int AS drafts,
         COUNT(*) FILTER (WHERE status='PENDING')::int AS pending,
         COUNT(*) FILTER (WHERE status='APPROVED')::int AS approved,
         COUNT(*) FILTER (WHERE status='CHANGES_REQUESTED')::int AS changes,
         COUNT(*) FILTER (WHERE status='REJECTED')::int AS rejected
       FROM biographies WHERE user_id=$1`,
      [userId]
    );
    const notifications = camelAll(
      await all(
        `SELECT id, kind, message, is_read, created_at FROM notifications
          WHERE user_id=$1 ORDER BY created_at DESC LIMIT 10`,
        [userId]
      )
    );
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        status: r.status,
        fullName: r.full_name,
        tagline: r.tagline,
        shortBio: r.short_bio,
        submittedAt: r.submitted_at,
        adminNote: r.admin_note,
        updatedAt: r.updated_at,
        category: r.category_name ? { name: r.category_name } : null,
      })),
      counts: {
        drafts: counts?.drafts ?? 0,
        pending: counts?.pending ?? 0,
        approved: counts?.approved ?? 0,
        changesRequested: counts?.changes ?? 0,
        rejected: counts?.rejected ?? 0,
      },
      notifications,
      user: { name: req.user!.name, email: req.user!.email },
    });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(biographySchema, req, res);
    if (!body) return;
    const id = await createBiography(req.user!.id, body);
    res.status(201).json({ id });
  })
);

export default router;
