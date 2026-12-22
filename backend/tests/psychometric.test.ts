import test from "node:test";
import assert from "node:assert/strict";
import {
  APTITUDE_DURATION_MS,
  canViewResult,
  effectiveValue,
  isExpired,
  labelFor,
  scoreAptitude,
  scorePersonality,
  validateAptitudeQuestions,
  type AptitudeQuestion,
  type PersonalityQuestion,
} from "../lib/psychometric-scoring";
import { APTITUDE_SEED, PERSONALITY_SEED } from "../lib/psychometric-questions-data";

const personalityQuestions: PersonalityQuestion[] = PERSONALITY_SEED.map(([item, trait, keyDirection], i) => ({
  id: i + 1,
  itemNumber: item,
  trait,
  keyDirection,
}));

const aptitudeQuestions: AptitudeQuestion[] = APTITUDE_SEED.map(([code, section, , , options, correctIndex], i) => ({
  id: i + 1,
  code,
  section,
  correctIndex,
  optionCount: options.length,
}));

function allAnswers(value: number): Record<string, number> {
  return Object.fromEntries(personalityQuestions.map((q) => [String(q.id), value]));
}

test("IPIP data has 50 items, 10 per trait, and 30 aptitude sample questions", () => {
  assert.equal(PERSONALITY_SEED.length, 50);
  const traits = PERSONALITY_SEED.reduce<Record<string, number>>((acc, [, trait]) => {
    acc[trait] = (acc[trait] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(Object.values(traits), [10, 10, 10, 10, 10]);
  assert.equal(APTITUDE_SEED.length, 30);
  assert.equal(APTITUDE_SEED.filter((q) => q[1] === "logical").length, 10);
  assert.equal(APTITUDE_SEED.filter((q) => q[1] === "numerical").length, 10);
  assert.equal(APTITUDE_SEED.filter((q) => q[1] === "verbal").length, 10);
});

test("each aptitude question has exactly one valid correct answer and 4 options", () => {
  const result = validateAptitudeQuestions(aptitudeQuestions);
  assert.equal(result.ok, true, result.errors.join("; "));
  for (const q of aptitudeQuestions) {
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3);
    assert.equal(q.optionCount, 4);
  }
  const bad = validateAptitudeQuestions([{ ...aptitudeQuestions[0], correctIndex: 4 }]);
  assert.equal(bad.ok, false);
});

test("personality scoring: all 1s (reverse-keyed items boost Emotional Stability)", () => {
  const result = scorePersonality(allAnswers(1), personalityQuestions);
  assert.equal(result.complete, true);
  assert.equal(result.answered, 50);
  assert.deepEqual(
    Object.fromEntries(Object.entries(result.traits!).map(([k, v]) => [k, [v.sum, v.percent, v.label]])),
    {
      extraversion: [30, 50, "Medium"],
      agreeableness: [26, 40, "Medium"],
      conscientiousness: [26, 40, "Medium"],
      emotional_stability: [42, 80, "High"],
      intellect: [22, 30, "Low"],
    }
  );
});

test("personality scoring: all 5s (Emotional Stability direction is correct → Low)", () => {
  const result = scorePersonality(allAnswers(5), personalityQuestions);
  assert.equal(result.complete, true);
  assert.deepEqual(
    Object.fromEntries(Object.entries(result.traits!).map(([k, v]) => [k, [v.sum, v.percent, v.label]])),
    {
      extraversion: [30, 50, "Medium"],
      agreeableness: [34, 60, "Medium"],
      conscientiousness: [34, 60, "Medium"],
      emotional_stability: [18, 20, "Low"],
      intellect: [38, 70, "High"],
    }
  );
});

test("personality scoring: all 3s gives 30 / 50% / Medium on every trait", () => {
  const result = scorePersonality(allAnswers(3), personalityQuestions);
  assert.equal(result.complete, true);
  for (const trait of Object.values(result.traits!)) {
    assert.equal(trait.sum, 30);
    assert.equal(trait.percent, 50);
    assert.equal(trait.label, "Medium");
  }
});

test("reverse-keyed items score 6 - value; labels use <35 Low, 35-65 Medium, >65 High", () => {
  assert.equal(effectiveValue(1, -1), 5);
  assert.equal(effectiveValue(5, -1), 1);
  assert.equal(effectiveValue(3, -1), 3);
  assert.equal(effectiveValue(4, 1), 4);
  assert.equal(labelFor(34.99), "Low");
  assert.equal(labelFor(35), "Medium");
  assert.equal(labelFor(65), "Medium");
  assert.equal(labelFor(65.01), "High");
});

test("unanswered personality items block scoring and are reported", () => {
  const answers = allAnswers(4);
  delete answers["7"];
  delete answers["23"];
  const result = scorePersonality(answers, personalityQuestions);
  assert.equal(result.complete, false);
  assert.equal(result.answered, 48);
  assert.equal(result.total, 50);
  assert.deepEqual(result.missingIds, [7, 23]);
  assert.equal(result.traits, null);
});

test("aptitude scoring: 1 point per correct answer, no negative marking, per section + total", () => {
  const answers: Record<string, number> = {};
  aptitudeQuestions.forEach((q, i) => {
    // answer the first 3 logical, first 2 numerical and all 10 verbal correctly
    const shouldBeCorrect =
      q.section === "verbal" ||
      (q.section === "logical" && i < 3) ||
      (q.section === "numerical" && i < 13 && i - 10 < 2);
    answers[String(q.id)] = shouldBeCorrect ? q.correctIndex : (q.correctIndex + 1) % 4;
  });
  const result = scoreAptitude(answers, aptitudeQuestions);
  assert.equal(result.sections.logical.correct, 3);
  assert.equal(result.sections.numerical.correct, 2);
  assert.equal(result.sections.verbal.correct, 10);
  assert.equal(result.total.correct, 15);
  assert.equal(result.total.total, 30);
  assert.equal(result.total.percent, 50);
  assert.equal(result.expired, false);
});

test("expired timer: isExpired and late saved answers are ignored (auto-submit uses saved answers)", () => {
  const start = new Date("2026-12-22T10:00:00.000Z");
  const expiresAt = new Date(start.getTime() + APTITUDE_DURATION_MS).toISOString();
  assert.equal(APTITUDE_DURATION_MS, 30 * 60 * 1000);
  assert.equal(isExpired(new Date(expiresAt), expiresAt), false);
  assert.equal(isExpired(new Date(Date.parse(expiresAt) + 1), expiresAt), true);

  const before = new Date(start.getTime() + 1000).toISOString();
  const after = new Date(Date.parse(expiresAt) + 5000).toISOString();
  const answers: Record<string, { choice: number; savedAt: string }> = {
    "1": { choice: aptitudeQuestions[0].correctIndex, savedAt: before },
    "2": { choice: aptitudeQuestions[1].correctIndex, savedAt: after }, // late → ignored
    "3": { choice: aptitudeQuestions[2].correctIndex, savedAt: after }, // late → ignored
  };
  const result = scoreAptitude(answers, aptitudeQuestions, {
    expiresAt,
    now: new Date(Date.parse(expiresAt) + 10_000),
  });
  assert.equal(result.expired, true);
  assert.deepEqual(result.ignoredLate, [2, 3]);
  assert.equal(result.total.correct, 1);
});

test("access control: only the attempt owner or an admin can view a result", () => {
  const owner = { id: "user-1", role: "USER" as const };
  const admin = { id: "admin-1", role: "ADMIN" as const };
  const other = { id: "user-2", role: "USER" as const };
  assert.equal(canViewResult(owner, "user-1"), true);
  assert.equal(canViewResult(admin, "user-1"), true);
  assert.equal(canViewResult(other, "user-1"), false);
  assert.equal(canViewResult(null, "user-1"), false);
});
