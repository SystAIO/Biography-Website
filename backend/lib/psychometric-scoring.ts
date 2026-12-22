/**
 * Server-side psychometric scoring. This module is never imported by the
 * frontend: correct answers and IPIP key directions stay on the server.
 *
 * Personality: 50 IPIP Big-Five markers, 10 per trait, values 1–5.
 *   Reverse-keyed items (keyDirection = -1) score 6 - value.
 *   Trait sum = 10..50; percent = (sum - 10) / 40 * 100.
 *   Labels: Low (<35), Medium (35–65), High (>65).
 *   These are scores, NOT percentiles (no comparison group).
 *
 * Aptitude: 30 sample MCQs (10 logical, 10 numerical, 10 verbal), 1 point per
 *   correct answer, no negative marking, 30-minute server-enforced timer.
 */

export const APTITUDE_DURATION_MS = 30 * 60 * 1000;
export const APTITUDE_SECTIONS = ["logical", "numerical", "verbal"] as const;
export const PERSONALITY_TRAITS = [
  "extraversion",
  "agreeableness",
  "conscientiousness",
  "emotional_stability",
  "intellect",
] as const;

export type AptitudeSection = (typeof APTITUDE_SECTIONS)[number];
export type PersonalityTrait = (typeof PERSONALITY_TRAITS)[number];

export type PersonalityQuestion = {
  id: number;
  trait: PersonalityTrait;
  keyDirection: 1 | -1;
};

export type AptitudeQuestion = {
  id: number;
  code: string;
  section: AptitudeSection;
  correctIndex: number;
  optionCount?: number;
};

/** A stored answer is either a bare number or { choice, savedAt }. */
export type StoredAnswer = number | { choice: number; savedAt?: string | null };

export type TraitScore = {
  sum: number;
  percent: number;
  label: "Low" | "Medium" | "High";
  answered: number;
};

export type SectionScore = {
  correct: number;
  total: number;
  percent: number;
};

export function isExpired(now: Date | number, expiresAt?: string | Date | number | null): boolean {
  if (!expiresAt) return false;
  const deadline = new Date(expiresAt).getTime();
  const current = now instanceof Date ? now.getTime() : now;
  return Number.isNaN(deadline) ? false : current > deadline;
}

export function labelFor(percent: number): "Low" | "Medium" | "High" {
  if (percent < 35) return "Low";
  if (percent > 65) return "High";
  return "Medium";
}

export function effectiveValue(value: number, keyDirection: 1 | -1): number {
  return keyDirection === 1 ? value : 6 - value;
}

function asAnswer(entry: StoredAnswer | undefined): { choice: number; savedAt: string | null } | null {
  if (entry === undefined || entry === null) return null;
  if (typeof entry === "number") return { choice: entry, savedAt: null };
  if (typeof entry === "object" && typeof entry.choice === "number") {
    return { choice: entry.choice, savedAt: entry.savedAt || null };
  }
  return null;
}

/**
 * Scores the Big Five. Returns complete=false when any of the 50 items is
 * unanswered or invalid — callers must block submission in that case.
 */
export function scorePersonality(
  answers: Record<string, StoredAnswer | undefined>,
  questions: PersonalityQuestion[]
): {
  complete: boolean;
  answered: number;
  total: number;
  missingIds: number[];
  traits: Record<PersonalityTrait, TraitScore> | null;
} {
  const totals: Record<PersonalityTrait, { sum: number; answered: number }> = {
    extraversion: { sum: 0, answered: 0 },
    agreeableness: { sum: 0, answered: 0 },
    conscientiousness: { sum: 0, answered: 0 },
    emotional_stability: { sum: 0, answered: 0 },
    intellect: { sum: 0, answered: 0 },
  };
  const missingIds: number[] = [];
  let answered = 0;

  for (const question of questions) {
    const parsed = asAnswer(answers[String(question.id)]);
    const value = parsed?.choice;
    if (!value || !Number.isInteger(value) || value < 1 || value > 5) {
      missingIds.push(question.id);
      continue;
    }
    answered += 1;
    totals[question.trait].sum += effectiveValue(value, question.keyDirection);
    totals[question.trait].answered += 1;
  }

  const complete = missingIds.length === 0 && questions.length > 0;
  const traits = complete
    ? (Object.fromEntries(
        PERSONALITY_TRAITS.map((trait) => {
          const sum = totals[trait].sum;
          const percent = ((sum - 10) / 40) * 100;
          return [trait, { sum, percent, label: labelFor(percent), answered: totals[trait].answered }];
        })
      ) as Record<PersonalityTrait, TraitScore>)
    : null;

  return { complete, answered, total: questions.length, missingIds, traits };
}

/**
 * Scores aptitude. Answers saved after the server deadline are ignored even
 * if they somehow reached storage; no negative marking; blanks score 0.
 */
export function scoreAptitude(
  answers: Record<string, StoredAnswer | undefined>,
  questions: AptitudeQuestion[],
  options: { expiresAt?: string | Date | number | null; now?: Date | number } = {}
): {
  sections: Record<AptitudeSection, SectionScore>;
  total: SectionScore;
  expired: boolean;
  ignoredLate: number[];
} {
  const now = options.now ?? new Date();
  const expired = isExpired(now, options.expiresAt);
  const ignoredLate: number[] = [];

  const buckets: Record<AptitudeSection, { correct: number; total: number }> = {
    logical: { correct: 0, total: 0 },
    numerical: { correct: 0, total: 0 },
    verbal: { correct: 0, total: 0 },
  };
  let totalCorrect = 0;

  for (const question of questions) {
    buckets[question.section].total += 1;
    const parsed = asAnswer(answers[String(question.id)]);
    if (!parsed) continue;
    if (
      parsed.savedAt &&
      options.expiresAt &&
      new Date(parsed.savedAt).getTime() > new Date(options.expiresAt).getTime()
    ) {
      ignoredLate.push(question.id);
      continue;
    }
    if (parsed.choice === question.correctIndex) {
      buckets[question.section].correct += 1;
      totalCorrect += 1;
    }
  }

  const toScore = (b: { correct: number; total: number }): SectionScore => ({
    correct: b.correct,
    total: b.total,
    percent: b.total ? (b.correct / b.total) * 100 : 0,
  });

  return {
    sections: {
      logical: toScore(buckets.logical),
      numerical: toScore(buckets.numerical),
      verbal: toScore(buckets.verbal),
    },
    total: toScore({ correct: totalCorrect, total: questions.length }),
    expired,
    ignoredLate,
  };
}

/** Every aptitude question must have exactly one valid correct option. */
export function validateAptitudeQuestions(questions: AptitudeQuestion[]): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const q of questions) {
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      errors.push(`${q.code}: correctIndex must be an integer 0–3`);
    }
    if (q.optionCount !== undefined && q.optionCount !== 4) {
      errors.push(`${q.code}: expected exactly 4 options, got ${q.optionCount}`);
    }
  }
  const codes = new Set(questions.map((q) => q.code));
  if (codes.size !== questions.length) errors.push("Duplicate aptitude question codes found");
  return { ok: errors.length === 0, errors };
}

/** Only the attempt owner or an admin may view a result. */
export function canViewResult(
  viewer: { id: string; role: "USER" | "ADMIN" } | null | undefined,
  attemptUserId: string
): boolean {
  if (!viewer) return false;
  return viewer.role === "ADMIN" || viewer.id === attemptUserId;
}
