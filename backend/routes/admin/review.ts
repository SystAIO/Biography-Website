import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { decisionSchema } from "../../lib/validate";
import { requireAdmin } from "../../lib/auth";
import { one, query, withTransaction } from "../../lib/db";
import { loadBiography, canTransition, type Status } from "../../lib/biography";
import { sendEmail, sendAdminNotice } from "../../lib/email";
import {
  biographyApprovedEmail,
  changesRequestedEmail,
  biographyRejectedEmail,
} from "../../emails/templates";

const router = Router();
router.use(requireAdmin);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const full = await loadBiography(req.params.id);
    if (!full) return res.status(404).json({ error: "Biography not found." });
    res.json({ biography: full });
  })
);

const TARGET: Record<string, Status> = {
  APPROVE: "APPROVED",
  CHANGES: "CHANGES_REQUESTED",
  REJECT: "REJECTED",
};

router.post(
  "/:id/decision",
  asyncHandler(async (req, res) => {
    const body = parseBody(decisionSchema, req, res);
    if (!body) return;
    if (body.decision !== "APPROVE" && !body.note.trim()) {
      return res.status(400).json({ error: "A note to the submitter is required." });
    }

    const result = await withTransaction(async (client) => {
      const row = await client.query("SELECT * FROM biographies WHERE id=$1 FOR UPDATE", [req.params.id]);
      const bio = row.rows[0];
      if (!bio) return { error: "Biography not found.", code: 404 };
      const target = TARGET[body.decision];
      if (!canTransition(bio.status, target)) {
        return { error: `Cannot change status from ${bio.status} to ${target}.`, code: 400 };
      }
      if (target === "APPROVED" && (!bio.short_bio || !bio.category_id)) {
        return { error: "A short bio and category are required before publishing.", code: 400 };
      }

      const full = await loadBiography(bio.id, client);
      await client.query(
        `UPDATE biographies SET status=$2, admin_note=$3, reviewed_at=now(), reviewed_by_id=$4,
           submitted_at=NULL,
           published_at=CASE WHEN $2='APPROVED' THEN now()
                             WHEN live_data IS NOT NULL THEN published_at ELSE NULL END,
           live_data=CASE WHEN $2='APPROVED' THEN $5::jsonb ELSE live_data END,
           updated_at=now()
         WHERE id=$1`,
        [bio.id, target, body.note || null, req.user!.id, JSON.stringify(full)]
      );
      await client.query(
        `INSERT INTO audit_logs (admin_id, biography_id, action, note)
         VALUES ($1,$2,$3,$4)`,
        [req.user!.id, bio.id, target, body.note]
      );
      await client.query(
        `INSERT INTO notifications (user_id, biography_id, kind, message)
         VALUES ($1,$2,$3,$4)`,
        [
          bio.user_id,
          bio.id,
          target,
          target === "APPROVED"
            ? `Your biography "${bio.full_name}" was approved and is now live.`
            : target === "CHANGES_REQUESTED"
              ? `Changes were requested for "${bio.full_name}".`
              : `Your biography "${bio.full_name}" was rejected.`,
        ]
      );
      return { ok: true, status: target, userEmail: bio.submitter_email, userName: bio.submitter_name, slug: bio.slug, note: body.note, fullName: bio.full_name };
    });

    if ("error" in result && result.error) {
      return res.status(result.code || 400).json({ error: result.error });
    }

    // `submitter_email`/`submitter_name` are not real columns; fetch from users.
    const user = await one<any>("SELECT name, email FROM users WHERE id=$1", [
      (await one<any>("SELECT user_id FROM biographies WHERE id=$1", [req.params.id]))?.user_id,
    ]);
    const to = user?.email || "";
    if (to) {
      let email;
      if (result.status === "APPROVED") email = biographyApprovedEmail(user!.name, result.fullName!, result.slug!);
      else if (result.status === "CHANGES_REQUESTED") email = changesRequestedEmail(user!.name, result.fullName!, result.note!);
      else email = biographyRejectedEmail(user!.name, result.fullName!, result.note!);
      await sendEmail(to, email);
    }

    // Ask the frontend to revalidate the cached home / browse / detail pages.
    try {
      await fetch(`${process.env.FRONTEND_URL || "http://localhost:3000"}/api/revalidate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-revalidate-secret": process.env.SESSION_SECRET || "",
        },
        body: JSON.stringify({ tags: ["biographies", "categories", `biography:${result.slug}`] }),
      });
    } catch {
      // Revalidation is best-effort; ISR timer still refreshes the page.
    }

    res.json({ ok: true, status: result.status });
  })
);

export default router;
