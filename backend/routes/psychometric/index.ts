/**
 * Psychometric test API (test-taker side).
 * All routes require a signed-in user; every attempt is linked to req.user.id.
 * Correct answers and IPIP key directions never leave the server here.
 */
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, parseBody } from "../../lib/http";
import { requireAuth } from "../../lib/auth";
import { query } from "../../lib/db";
import { APTITUDE_DURATION_MS, canViewResult, isExpired, scorePersonality } from "../../lib/psychometric-scoring";
import {
  finalizeAttempt,
  loadAttempt,
  loadAptitudeQuestions,
  loadPersonalityQuestions,
  saveAnswer,
} from "../../lib/psychometric-store";

const router = Router();
router.use(requireAuth);

function attemptView(attempt: any | null, now = new Date()) {
  if (!attempt) return null;
  return {
    id: attempt.id,
    userId: attempt.user_id,
    status: attempt.status,
    consentAt: attempt.consent_at,
    aptitudeStartedAt: attempt.aptitude_started_at,
    aptitudeExpiresAt: attempt.aptitude_expires_at,
    submittedAt: attempt.submitted_at,
    personalityAnswers: attempt.personality_answers || {},
    aptitudeAnswers: attempt.aptitude_answers || {},
    serverNow: now.toISOString(),
    expired: isExpired(now, attempt.aptitude_expires_at),
  };
}

router.get("/questions", asyncHandler(async (_req, res) => {
  const personality = await loadPersonalityQuestions();
  const { publicQuestions } = await loadAptitudeQuestions();
  // Strip keyDirection — scoring keys are server-only.
  res.json({
    personality: personality.map((q) => ({ id: q.id, itemNumber: q.itemNumber, trait: q.trait, text: q.text })),
    aptitude: publicQuestions,
  });
}));

router.post("/start", asyncHandler(async (req, res) => {
  const body = parseBody(z.object({ consent: z.literal(true) }), req, res);
  if (!body) return;
  let attempt = await loadAttempt(req.user!.id);
  if (!attempt) {
    attempt = await query(
      "INSERT INTO psychometric_attempts (user_id, consent_at) VALUES ($1, now()) RETURNING *",
      [req.user!.id]
    ).then((r) => r.rows[0]);
  }
  res.json({ attempt: attemptView(attempt) });
}));

router.get("/attempt", asyncHandler(async (req, res) => {
  const attempt = await loadAttempt(req.user!.id);
  res.json({ attempt: attemptView(attempt) });
}));

router.post("/start-aptitude", asyncHandler(async (req, res) => {
  let attempt = await loadAttempt(req.user!.id);
  if (!attempt) return res.status(400).json({ error: "Start the test and give consent first." });
  if (attempt.status === "submitted") return res.status(400).json({ error: "This test has already been submitted." });
  if (isExpired(new Date(), attempt.aptitude_expires_at)) {
    const result = await finalizeAttempt(attempt);
    return res.status(409).json({ error: "The aptitude timer has expired. Your saved answers were submitted.", expired: true, result });
  }

  // Personality is untimed but must be complete before the aptitude clock starts.
  const personality = await loadPersonalityQuestions();
  const score = scorePersonality(attempt.personality_answers || {}, personality);
  if (!score.complete) {
    return res.status(400).json({
      error: `Answer all ${score.total} personality items before starting the timed aptitude section.`,
      answered: score.answered,
      missing: score.missingIds,
    });
  }

  if (!attempt.aptitude_started_at) {
    const expires = new Date(Date.now() + APTITUDE_DURATION_MS).toISOString();
    attempt = await query(
      `UPDATE psychometric_attempts
          SET aptitude_started_at=now(), aptitude_expires_at=$2::timestamptz, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [attempt.id, expires]
    ).then((r) => r.rows[0]);
  }
  res.json({ attempt: attemptView(attempt) });
}));

const answerSchema = z.object({
  section: z.enum(["personality", "aptitude"]),
  questionId: z.number().int().positive(),
  value: z.number().int(),
});

router.post("/answers", asyncHandler(async (req, res) => {
  const body = parseBody(answerSchema, req, res);
  if (!body) return;
  let attempt = await loadAttempt(req.user!.id);
  if (!attempt) return res.status(400).json({ error: "Start the test first." });
  if (attempt.status === "submitted") return res.status(400).json({ error: "This test has already been submitted." });

  const now = new Date();
  // Server-enforced timer: late answers are rejected and the attempt is
  // auto-submitted with the answers already saved.
  if (isExpired(now, attempt.aptitude_expires_at)) {
    const result = await finalizeAttempt(attempt, now);
    return res.status(409).json({ error: "Time is up. Your saved answers were submitted.", expired: true, result });
  }

  if (body.section === "personality") {
    const valid = await query("SELECT id FROM psychometric_personality_questions WHERE id=$1", [body.questionId]);
    if (!valid.rowCount) return res.status(400).json({ error: "Unknown personality item." });
    if (body.value < 1 || body.value > 5) return res.status(400).json({ error: "Personality answers must be 1–5." });
    await saveAnswer(attempt.id, "personality_answers", body.questionId, body.value, now.toISOString());
  } else {
    if (!attempt.aptitude_started_at) {
      return res.status(400).json({ error: "Start the aptitude section before answering." });
    }
    const valid = await query("SELECT id FROM psychometric_aptitude_questions WHERE id=$1", [body.questionId]);
    if (!valid.rowCount) return res.status(400).json({ error: "Unknown aptitude question." });
    if (body.value < 0 || body.value > 3) return res.status(400).json({ error: "Choose one of the four options." });
    await saveAnswer(attempt.id, "aptitude_answers", body.questionId, body.value, now.toISOString());
  }

  attempt = await loadAttempt(req.user!.id);
  res.json({ attempt: attemptView(attempt) });
}));

router.post("/submit", asyncHandler(async (req, res) => {
  const attempt = await loadAttempt(req.user!.id);
  if (!attempt) return res.status(400).json({ error: "No attempt found." });
  if (attempt.status === "submitted") {
    const result = await query("SELECT * FROM psychometric_results WHERE attempt_id=$1", [attempt.id]).then((r) => r.rows[0]);
    return res.json({ result, alreadySubmitted: true });
  }

  const now = new Date();
  // Expired aptitude auto-submits with saved answers.
  if (isExpired(now, attempt.aptitude_expires_at)) {
    const result = await finalizeAttempt(attempt, now);
    return res.json({ result, expired: true });
  }

  const personality = await loadPersonalityQuestions();
  const score = scorePersonality(attempt.personality_answers || {}, personality);
  if (!score.complete) {
    return res.status(400).json({
      error: `Cannot submit with unanswered personality items (${score.answered}/${score.total} answered).`,
      missing: score.missingIds,
    });
  }

  const result = await finalizeAttempt(attempt, now);
  res.json({ result });
}));

router.get("/result", asyncHandler(async (req, res) => {
  const requestedUserId = typeof req.query.userId === "string" ? req.query.userId : req.user!.id;
  if (!canViewResult(req.user, requestedUserId)) {
    return res.status(403).json({ error: "You can only view your own result." });
  }
  const attempt = await query(
    "SELECT id, user_id FROM psychometric_attempts WHERE user_id=$1",
    [requestedUserId]
  ).then((r) => r.rows[0]);
  if (!attempt) return res.status(404).json({ error: "No result found." });
  const result = await query("SELECT * FROM psychometric_results WHERE attempt_id=$1", [attempt.id]).then((r) => r.rows[0]);
  if (!result) return res.status(404).json({ error: "No result found." });
  res.json({ result });
}));

export default router;
