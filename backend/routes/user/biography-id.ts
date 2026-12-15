import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { biographySchema, submitSchema } from "../../lib/validate";
import { requireAuth } from "../../lib/auth";
import { one, query } from "../../lib/db";
import { loadBiography, updateBiography, canTransition } from "../../lib/biography";
import { biographySubmittedEmail } from "../../emails/templates";
import { sendEmail, sendAdminNotice } from "../../lib/email";
import { newBiographyForReviewEmail } from "../../emails/templates";

const router = Router();
router.use(requireAuth);

async function owned(req: any, res: any) {
  const row = await one<{ id: string }>("SELECT id FROM biographies WHERE id=$1", [req.params.id]);
  if (!row) {
    res.status(404).json({ error: "Biography not found." });
    return null;
  }
  const owner = await one<{ user_id: string }>("SELECT user_id FROM biographies WHERE id=$1", [req.params.id]);
  if (owner?.user_id !== req.user.id && req.user.role !== "ADMIN") {
    res.status(403).json({ error: "You can only edit your own biographies." });
    return null;
  }
  return row.id;
}

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = await owned(req, res);
    if (!id) return;
    const biography = await loadBiography(id);
    res.json({ biography });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = await owned(req, res);
    if (!id) return;
    const body = parseBody(biographySchema, req, res);
    if (!body) return;
    const current = await one<any>("SELECT status FROM biographies WHERE id=$1", [id]);
    let status = current?.status;
    // Editing an approved biography keeps the last approved version live.
    if (status === "APPROVED") {
      const full = await loadBiography(id);
      await query("UPDATE biographies SET live_data=$2 WHERE id=$1", [id, JSON.stringify(full)]);
      status = "PENDING";
      await query("UPDATE biographies SET status='PENDING', submitted_at=now() WHERE id=$1", [id]);
    }
    await updateBiography(id, body);
    res.json({ ok: true, status });
  })
);

router.post(
  "/:id/submit",
  asyncHandler(async (req, res) => {
    const id = await owned(req, res);
    if (!id) return;
    const body = parseBody(submitSchema, req, res);
    if (!body) return;
    const current = await one<any>("SELECT status FROM biographies WHERE id=$1", [id]);
    if (!current || !canTransition(current.status, "PENDING")) {
      return res.status(400).json({ error: `Cannot submit a biography in ${current?.status ?? "unknown"} status.` });
    }
    await updateBiography(id, body);
    await query(
      `UPDATE biographies SET status='PENDING', submitted_at=now(), reviewed_at=NULL,
         admin_note=NULL, published_at=CASE WHEN live_data IS NULL THEN published_at ELSE published_at END
       WHERE id=$1`,
      [id]
    );
    await query(
      `INSERT INTO notifications (user_id, biography_id, kind, message)
       VALUES ($1,$2,'SUBMITTED','Your biography was submitted for review.')`,
      [req.user!.id, id]
    );
    await sendEmail(req.user!.email, biographySubmittedEmail(req.user!.name, body.fullName));
    const category = await one<{ name: string }>("SELECT name FROM categories WHERE id=$1", [body.categoryId]);
    await sendAdminNotice(
      newBiographyForReviewEmail(body.fullName, req.user!.name, category?.name || "Uncategorised")
    );
    res.json({ ok: true, status: "PENDING" });
  })
);

export default router;
