/** Admin-only psychometric management and result access. */
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, parseBody } from "../../lib/http";
import { requireAdmin } from "../../lib/auth";
import { all, one, query } from "../../lib/db";
import { loadAptitudeQuestions, loadPersonalityQuestions } from "../../lib/psychometric-store";

const router = Router();
router.use(requireAdmin);

router.get("/", asyncHandler(async (_req, res) => {
  const counts = await one<any>(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status='in_progress')::int AS in_progress,
            COUNT(*) FILTER (WHERE status='submitted')::int AS submitted
       FROM psychometric_attempts`
  );
  const attempts = await all<any>(
    `SELECT a.*, u.name AS user_name, u.email AS user_email
       FROM psychometric_attempts a JOIN users u ON u.id=a.user_id
      ORDER BY a.updated_at DESC LIMIT 200`
  );
  res.json({
    counts,
    attempts: attempts.map((a) => ({
      id: a.id,
      userId: a.user_id,
      userName: a.user_name,
      userEmail: a.user_email,
      status: a.status,
      consentAt: a.consent_at,
      aptitudeStartedAt: a.aptitude_started_at,
      aptitudeExpiresAt: a.aptitude_expires_at,
      submittedAt: a.submitted_at,
      personalityAnswered: Object.keys(a.personality_answers || {}).length,
      aptitudeAnswered: Object.keys(a.aptitude_answers || {}).length,
      updatedAt: a.updated_at,
    })),
  });
}));

router.get("/questions", asyncHandler(async (_req, res) => {
  const personality = await loadPersonalityQuestions(); // includes keyDirection
  const { scoringQuestions } = await loadAptitudeQuestions();
  const rows = await all<any>(
    "SELECT id, code, section, position, question, options, correct_index, is_sample FROM psychometric_aptitude_questions ORDER BY section, position"
  );
  const byId = new Map(scoringQuestions.map((q) => [q.id, q]));
  res.json({
    personality,
    aptitude: rows.map((r) => ({
      id: r.id,
      code: r.code,
      section: r.section,
      position: r.position,
      question: r.question,
      options: r.options,
      correctIndex: byId.get(r.id)?.correctIndex ?? r.correct_index,
      isSample: r.is_sample,
    })),
  });
}));

const editAptitudeSchema = z.object({
  question: z.string().min(1).max(1000),
  options: z.array(z.string().min(1).max(500)).length(4),
  correctIndex: z.number().int().min(0).max(3),
});

router.put("/questions/aptitude/:id", asyncHandler(async (req, res) => {
  const body = parseBody(editAptitudeSchema, req, res);
  if (!body) return;
  const result = await query(
    `UPDATE psychometric_aptitude_questions
        SET question=$2, options=$3::jsonb, correct_index=$4, updated_at=now()
      WHERE id=$1 RETURNING *`,
    [req.params.id, body.question, JSON.stringify(body.options), body.correctIndex]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Question not found." });
  res.json({ ok: true, question: result.rows[0] });
}));

const editPersonalitySchema = z.object({
  text: z.string().min(1).max(500),
  keyDirection: z.union([z.literal(1), z.literal(-1)]),
});

router.put("/questions/personality/:id", asyncHandler(async (req, res) => {
  const body = parseBody(editPersonalitySchema, req, res);
  if (!body) return;
  const result = await query(
    "UPDATE psychometric_personality_questions SET text=$2, key_direction=$3 WHERE id=$1 RETURNING *",
    [req.params.id, body.text, body.keyDirection]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Item not found." });
  res.json({ ok: true, question: result.rows[0] });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const attempt = await one<any>(
    `SELECT a.*, u.name AS user_name, u.email AS user_email
       FROM psychometric_attempts a JOIN users u ON u.id=a.user_id
      WHERE a.id=$1`,
    [req.params.id]
  );
  if (!attempt) return res.status(404).json({ error: "Attempt not found." });
  const result = await one<any>("SELECT * FROM psychometric_results WHERE attempt_id=$1", [attempt.id]);
  res.json({ attempt, result });
}));

/** Only an admin can reset a user's single attempt. */
router.post("/:id/reset", asyncHandler(async (req, res) => {
  const result = await query("DELETE FROM psychometric_attempts WHERE id=$1 RETURNING id", [req.params.id]);
  if (!result.rowCount) return res.status(404).json({ error: "Attempt not found." });
  res.json({ ok: true, reset: true });
}));

export default router;
