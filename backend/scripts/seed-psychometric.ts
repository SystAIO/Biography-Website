/**
 * Idempotent psychometric seed data.
 * INSERT ... ON CONFLICT DO NOTHING: seeding twice never creates duplicates
 * and never overwrites edits made in the database or admin UI.
 */
import "dotenv/config";
import { query, all, getPool } from "../lib/db";
import { APTITUDE_SEED, PERSONALITY_SEED } from "../lib/psychometric-questions-data";
import { validateAptitudeQuestions, type AptitudeQuestion } from "../lib/psychometric-scoring";

async function main() {
  await query("SELECT 1");

  for (const [itemNumber, trait, keyDirection, text] of PERSONALITY_SEED) {
    await query(
      `INSERT INTO psychometric_personality_questions (item_number, trait, key_direction, text)
       VALUES ($1,$2,$3,$4) ON CONFLICT (item_number) DO NOTHING`,
      [itemNumber, trait, keyDirection, text]
    );
  }

  for (const [code, section, position, question, options, correctIndex] of APTITUDE_SEED) {
    await query(
      `INSERT INTO psychometric_aptitude_questions
         (code, section, position, question, options, correct_index, is_sample)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,true) ON CONFLICT (code) DO NOTHING`,
      [code, section, position, question, JSON.stringify(options), correctIndex]
    );
  }

  const dbQuestions = await all<any>(
    "SELECT id, code, section, question, options, correct_index FROM psychometric_aptitude_questions ORDER BY section, position"
  );
  const validation = validateAptitudeQuestions(
    dbQuestions.map((q) => ({
      id: q.id,
      code: q.code,
      section: q.section,
      correctIndex: q.correct_index,
      optionCount: Array.isArray(q.options) ? q.options.length : 0,
    })) as AptitudeQuestion[]
  );
  if (!validation.ok) throw new Error(`Aptitude question validation failed: ${validation.errors.join("; ")}`);

  console.log(`Personality items in DB: ${(await all<any>("SELECT COUNT(*)::int AS n FROM psychometric_personality_questions"))[0].n}`);
  console.log(`Aptitude questions in DB: ${dbQuestions.length} (all have exactly one valid correct answer)\n`);
  console.log("=== 30 SAMPLE APTITUDE QUESTIONS WITH ANSWERS ===");
  for (const q of dbQuestions) {
    const opts = Array.isArray(q.options) ? q.options : [];
    console.log(`${q.code} [${q.section}] ${q.question}`);
    console.log(`   A) ${opts[0]}  B) ${opts[1]}  C) ${opts[2]}  D) ${opts[3]}`);
    console.log(`   ANSWER: ${String.fromCharCode(65 + q.correct_index)}) ${opts[q.correct_index]}\n`);
  }
  await getPool().end();
}

main().catch((error) => {
  console.error("Psychometric seed failed:", error);
  process.exit(1);
});
