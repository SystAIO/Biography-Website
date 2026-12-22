/** DB helpers for psychometric questions, attempts and results. */
import { all, one, query } from "./db";
import {
  APTITUDE_DURATION_MS,
  scoreAptitude,
  scorePersonality,
  type AptitudeQuestion,
  type PersonalityQuestion,
} from "./psychometric-scoring";

export type PublicPersonalityQuestion = PersonalityQuestion & { itemNumber: number; text: string };
export type PublicAptitudeQuestion = {
  id: number;
  code: string;
  section: "logical" | "numerical" | "verbal";
  position: number;
  question: string;
  options: string[];
};

export async function loadPersonalityQuestions(): Promise<PublicPersonalityQuestion[]> {
  const rows = await all<any>(
    "SELECT id, item_number, trait, text, key_direction FROM psychometric_personality_questions ORDER BY item_number"
  );
  return rows.map((r) => ({
    id: r.id,
    itemNumber: r.item_number,
    trait: r.trait,
    keyDirection: r.key_direction as 1 | -1,
    text: r.text,
  }));
}

/** Public question payload — NEVER includes correct_index. */
export async function loadAptitudeQuestions(): Promise<{
  publicQuestions: PublicAptitudeQuestion[];
  scoringQuestions: AptitudeQuestion[];
}> {
  const rows = await all<any>(
    "SELECT id, code, section, position, question, options, correct_index FROM psychometric_aptitude_questions ORDER BY section, position, id"
  );
  return {
    publicQuestions: rows.map((r) => ({
      id: r.id,
      code: r.code,
      section: r.section,
      position: r.position,
      question: r.question,
      options: r.options,
    })),
    scoringQuestions: rows.map((r) => ({
      id: r.id,
      code: r.code,
      section: r.section,
      correctIndex: r.correct_index,
      optionCount: Array.isArray(r.options) ? r.options.length : 0,
    })),
  };
}

export async function loadAttempt(userId: string) {
  return one<any>("SELECT * FROM psychometric_attempts WHERE user_id=$1", [userId]);
}

export async function saveAnswer(
  attemptId: string,
  column: "personality_answers" | "aptitude_answers",
  questionId: number,
  value: number,
  savedAt = new Date().toISOString()
) {
  await query(
    `UPDATE psychometric_attempts
        SET ${column} = jsonb_set(COALESCE(${column}, '{}'::jsonb), ARRAY[$2::text], $3::jsonb, true),
            updated_at = now()
      WHERE id = $1`,
    [attemptId, String(questionId), JSON.stringify({ choice: value, savedAt })]
  );
}

/** Computes scores on the server, persists the result and marks the attempt submitted. */
export async function finalizeAttempt(attempt: any, now = new Date()) {
  if (attempt.status === "submitted") {
    const existing = await one<any>(
      "SELECT * FROM psychometric_results WHERE attempt_id=$1",
      [attempt.id]
    );
    return existing;
  }
  const personality = await loadPersonalityQuestions();
  const { scoringQuestions } = await loadAptitudeQuestions();
  const personalityScore = scorePersonality(attempt.personality_answers || {}, personality);
  const aptitudeScore = scoreAptitude(attempt.aptitude_answers || {}, scoringQuestions, {
    expiresAt: attempt.aptitude_expires_at,
    now,
  });

  const saved = await one<any>(
    `INSERT INTO psychometric_results (attempt_id, user_id, personality_scores, personality_complete, aptitude_scores)
     VALUES ($1,$2,$3::jsonb,$4,$5::jsonb)
     ON CONFLICT (attempt_id) DO UPDATE SET
       personality_scores = EXCLUDED.personality_scores,
       personality_complete = EXCLUDED.personality_complete,
       aptitude_scores = EXCLUDED.aptitude_scores
     RETURNING *`,
    [
      attempt.id,
      attempt.user_id,
      JSON.stringify(personalityScore.traits),
      personalityScore.complete,
      JSON.stringify({
        sections: aptitudeScore.sections,
        total: aptitudeScore.total,
        expired: aptitudeScore.expired,
      }),
    ]
  );
  await query(
    "UPDATE psychometric_attempts SET status='submitted', submitted_at=now(), updated_at=now() WHERE id=$1",
    [attempt.id]
  );
  return saved;
}
