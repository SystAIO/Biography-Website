"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Loader2 } from "lucide-react";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import { api, post, ApiError } from "@/lib/api";

type PersonalityQ = { id: number; itemNumber: number; trait: string; text: string };
type AptitudeQ = { id: number; code: string; section: string; position: number; question: string; options: string[] };
type Attempt = {
  id: string;
  status: "in_progress" | "submitted";
  consentAt: string | null;
  aptitudeStartedAt: string | null;
  aptitudeExpiresAt: string | null;
  submittedAt: string | null;
  personalityAnswers: Record<string, { choice: number; savedAt?: string }>;
  aptitudeAnswers: Record<string, { choice: number; savedAt?: string }>;
  serverNow: string;
  expired: boolean;
};
type TraitScore = { sum: number; percent: number; label: "Low" | "Medium" | "High"; answered: number };
type SectionScore = { correct: number; total: number; percent: number };
type Result = {
  personality_scores: Record<string, TraitScore> | null;
  personality_complete: boolean;
  aptitude_scores: {
    sections: Record<string, SectionScore>;
    total: SectionScore;
    expired: boolean;
  } | null;
};

type Step = "intro" | "personality" | "aptitude-intro" | "aptitude" | "result";

const LIKERT = [
  { value: 1, label: "Strongly disagree" },
  { value: 2, label: "Disagree" },
  { value: 3, label: "Neither agree nor disagree" },
  { value: 4, label: "Agree" },
  { value: 5, label: "Strongly agree" },
];

const TRAIT_META: Record<string, { title: string; meaning: string }> = {
  extraversion: { title: "Extraversion", meaning: "How you gain energy in social settings and how readily you start conversations and engage with others." },
  agreeableness: { title: "Agreeableness", meaning: "How much you tend to cooperate, empathise and look out for other people's needs." },
  conscientiousness: { title: "Conscientiousness", meaning: "How you approach planning, reliability, order and attention to detail in your work." },
  emotional_stability: { title: "Emotional Stability", meaning: "How calm and steady you tend to be under pressure. Higher scores reflect greater calm; negatively worded items are reverse-scored." },
  intellect: { title: "Intellect / Imagination", meaning: "Your curiosity, imagination and comfort with abstract ideas and complex problems." },
};

const SECTION_LABELS: Record<string, string> = { logical: "Logical", numerical: "Numerical", verbal: "Verbal" };

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function PsychometricPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState<Step>("intro");
  const [personalityQuestions, setPersonalityQuestions] = useState<PersonalityQ[]>([]);
  const [aptitudeQuestions, setAptitudeQuestions] = useState<AptitudeQ[]>([]);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [pIndex, setPIndex] = useState(0);
  const [aIndex, setAIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const serverOffsetRef = useRef(0);
  const autoSubmittedRef = useRef(false);

  const syncClock = useCallback((current: Attempt) => {
    serverOffsetRef.current = Date.parse(current.serverNow) - Date.now();
    if (current.aptitudeExpiresAt) {
      setRemainingMs(Date.parse(current.aptitudeExpiresAt) - (Date.now() + serverOffsetRef.current));
    }
  }, []);

  const loadResult = useCallback(async () => {
    const data = await api<{ result: Result }>("/psychometric/result");
    setResult(data.result);
    setStep("result");
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<{ personality: PersonalityQ[]; aptitude: AptitudeQ[] }>("/psychometric/questions"),
      api<{ attempt: Attempt | null }>("/psychometric/attempt"),
    ])
      .then(async ([questions, state]) => {
        if (!active) return;
        setPersonalityQuestions(questions.personality || []);
        setAptitudeQuestions(questions.aptitude || []);
        const existing = state.attempt;
        if (!existing) return;
        setAttempt(existing);
        syncClock(existing);
        if (existing.status === "submitted") {
          await loadResult();
          return;
        }
        const answers = existing.personalityAnswers || {};
        const firstMissing = (questions.personality || []).findIndex((q) => !answers[String(q.id)]);
        if (firstMissing !== -1) {
          setPIndex(firstMissing);
          setStep("personality");
          return;
        }
        if (!existing.aptitudeStartedAt) {
          setStep("aptitude-intro");
          return;
        }
        if (Date.parse(existing.aptitudeExpiresAt || "") <= Date.now() + serverOffsetRef.current) {
          await post("/psychometric/submit");
          await loadResult();
          return;
        }
        const aAnswers = existing.aptitudeAnswers || {};
        const firstA = (questions.aptitude || []).findIndex((q) => !aAnswers[String(q.id)]);
        setAIndex(firstA === -1 ? 0 : firstA);
        setStep("aptitude");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load the test."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadResult, syncClock]);

  useEffect(() => {
    if (step !== "aptitude" || !attempt?.aptitudeExpiresAt) return;
    const timer = setInterval(() => {
      const remaining = Date.parse(attempt.aptitudeExpiresAt!) - (Date.now() + serverOffsetRef.current);
      setRemainingMs(remaining);
      if (remaining <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        post("/psychometric/submit")
          .then(() => loadResult())
          .catch(() => setError("Time is up, but submitting failed. Please retry."));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [step, attempt?.aptitudeExpiresAt, loadResult]);

  async function startTest() {
    setBusy(true);
    setError("");
    try {
      const data = await post<{ attempt: Attempt }>("/psychometric/start", { consent: true });
      setAttempt(data.attempt);
      setPIndex(0);
      setStep("personality");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start the test.");
    } finally {
      setBusy(false);
    }
  }

  async function saveAnswer(section: "personality" | "aptitude", questionId: number, value: number) {
    setError("");
    try {
      const data = await post<{ attempt: Attempt }>("/psychometric/answers", { section, questionId, value });
      setAttempt(data.attempt);
      syncClock(data.attempt);
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your answer.");
      return false;
    }
  }

  async function startAptitude() {
    setBusy(true);
    setError("");
    try {
      const data = await post<{ attempt: Attempt }>("/psychometric/start-aptitude");
      setAttempt(data.attempt);
      syncClock(data.attempt);
      setAIndex(0);
      setStep("aptitude");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start the aptitude section.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTest() {
    setBusy(true);
    setError("");
    try {
      await post("/psychometric/submit");
      await loadResult();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit the test.");
    } finally {
      setBusy(false);
    }
  }

  const pQuestion = personalityQuestions[pIndex];
  const aQuestion = aptitudeQuestions[aIndex];
  const pAnswers = attempt?.personalityAnswers || {};
  const aAnswers = attempt?.aptitudeAnswers || {};

  return (
    <main className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="container-page max-w-[860px] py-10 md:py-14">
        <Link href="/dashboard/submit" className="inline-flex items-center gap-2 text-[13px] font-medium text-muted hover:text-ember">
          <ArrowLeft size={15} aria-hidden="true" /> Back to your biography
        </Link>
        <p className="eyebrow mt-7">Section 7 · Optional</p>
        <h1 className="mt-2 text-[34px] md:text-[42px]">Psychometric test</h1>
        <p className="mt-2 text-[14px] text-muted">
          Career-guidance assessment for students and job applicants. Your results are visible only to you and admins
          and are indicative, not a clinical diagnosis.
        </p>
        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-[#e3b6ad] bg-[#fdf5f3] p-4 text-[14px] text-[#A3301A]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="card card-pad mt-8"><div className="skeleton h-40 w-full" /></div>
        ) : (
          <div className="mt-8">
            {/* Instructions + consent */}
            {step === "intro" && (
              <section className="card card-pad">
                <h2 className="text-[24px]">Instructions and consent</h2>
                <ul className="mt-5 space-y-3 text-[14px] leading-relaxed text-ink/85">
                  <li><strong>Part 1 — Personality (50 items):</strong> the public-domain IPIP Big-Five markers. Answer on a 5-point scale. No timer; your progress saves automatically.</li>
                  <li><strong>Part 2 — Aptitude (30 sample questions):</strong> 10 logical, 10 numerical and 10 verbal multiple-choice questions. A 30-minute timer starts only when you begin this part and is enforced by the server.</li>
                  <li><strong>One attempt:</strong> you can leave and resume at any time. Only an admin can reset your attempt.</li>
                  <li>Results are indicative guidance, <strong>not a clinical diagnosis or a percentile ranking</strong>, and never affect biography approval.</li>
                </ul>
                <label className="mt-7 flex items-start gap-3 text-[13px] leading-relaxed">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[#D2411E]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>I understand this is an optional indicative assessment and consent to my answers and results being stored for me and the site admin.</span>
                </label>
                <button type="button" className="btn btn-primary mt-6" disabled={!consent || busy} onClick={startTest}>
                  {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                  Begin test
                </button>
              </section>
            )}

            {/* Personality — one item per screen */}
            {step === "personality" && pQuestion && (
              <section className="card card-pad">
                <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
                  <span>Part 1 · Personality — item {pIndex + 1} of {personalityQuestions.length}</span>
                  <span>Progress saves automatically</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                  <div className="h-full rounded-full bg-ember transition-all" style={{ width: `${((pIndex + 1) / personalityQuestions.length) * 100}%` }} />
                </div>
                <h2 className="mt-7 text-[24px] leading-snug">{pQuestion.text}</h2>
                <p className="mt-2 text-[12px] text-muted">I am pleased to say that I…</p>
                <div className="mt-6 space-y-2.5">
                  {LIKERT.map((option) => {
                    const selected = pAnswers[String(pQuestion.id)]?.choice === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => void saveAnswer("personality", pQuestion.id, option.value)}
                        aria-pressed={selected}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[14px] transition ${
                          selected ? "border-ember bg-[#fff6f2] font-semibold" : "border-line bg-white hover:border-ink/40"
                        }`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] ${selected ? "border-ember bg-ember text-white" : "border-line text-muted"}`}>
                          {option.value}
                        </span>
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-7 flex items-center justify-between gap-3">
                  <button type="button" className="btn btn-outline" disabled={pIndex === 0} onClick={() => setPIndex((i) => i - 1)}>
                    <ArrowLeft size={15} aria-hidden="true" /> Back
                  </button>
                  {pIndex < personalityQuestions.length - 1 ? (
                    <button type="button" className="btn btn-primary" disabled={!pAnswers[String(pQuestion.id)]} onClick={() => setPIndex((i) => i + 1)}>
                      Next <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={startAptitude}>
                      {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                      Continue to aptitude
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Aptitude intro */}
            {step === "aptitude-intro" && (
              <section className="card card-pad">
                <h2 className="text-[24px]">Part 2 · Aptitude</h2>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  30 sample multiple-choice questions: 10 logical, 10 numerical and 10 verbal. One correct answer each,
                  no negative marking. The 30-minute timer starts now and is enforced by the server; when time ends,
                  your saved answers are submitted automatically.
                </p>
                <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-ember">
                  <Clock size={16} aria-hidden="true" /> 30:00 once you start
                </p>
                <button type="button" className="btn btn-primary mt-6" disabled={busy} onClick={startAptitude}>
                  {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                  Start 30-minute timer
                </button>
              </section>
            )}

            {/* Aptitude — one question per screen */}
            {step === "aptitude" && aQuestion && (
              <section className="card card-pad">
                <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
                  <span className="text-muted">
                    Part 2 · {SECTION_LABELS[aQuestion.section] || aQuestion.section} — question {aIndex + 1} of {aptitudeQuestions.length}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${remainingMs !== null && remainingMs < 120000 ? "text-[#A3301A]" : "text-ember"}`}>
                    <Clock size={14} aria-hidden="true" /> {remainingMs !== null ? formatClock(remainingMs) : "30:00"}
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                  <div className="h-full rounded-full bg-ember transition-all" style={{ width: `${((aIndex + 1) / aptitudeQuestions.length) * 100}%` }} />
                </div>
                <h2 className="mt-7 text-[22px] leading-snug">{aQuestion.question}</h2>
                <div className="mt-6 space-y-2.5">
                  {aQuestion.options.map((option, i) => {
                    const selected = aAnswers[String(aQuestion.id)]?.choice === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void saveAnswer("aptitude", aQuestion.id, i)}
                        aria-pressed={selected}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[14px] transition ${
                          selected ? "border-ember bg-[#fff6f2] font-semibold" : "border-line bg-white hover:border-ink/40"
                        }`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold ${selected ? "border-ember bg-ember text-white" : "border-line text-muted"}`}>
                          {String.fromCharCode(65 + i)}
                        </span>
                        {option}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-7 flex items-center justify-between gap-3">
                  <button type="button" className="btn btn-outline" disabled={aIndex === 0} onClick={() => setAIndex((i) => i - 1)}>
                    <ArrowLeft size={15} aria-hidden="true" /> Back
                  </button>
                  {aIndex < aptitudeQuestions.length - 1 ? (
                    <button type="button" className="btn btn-primary" disabled={!aAnswers[String(aQuestion.id)]} onClick={() => setAIndex((i) => i + 1)}>
                      Next <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={submitTest}>
                      {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                      Submit test
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Results */}
            {step === "result" && result && (
              <section className="space-y-6">
                <div className="card card-pad">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 size={22} className="text-success" aria-hidden="true" />
                    <h2 className="text-[24px]">Your results</h2>
                  </div>
                  <p className="mt-2 text-[13px] text-muted">
                    These scores are indicative guidance based on your answers, not a clinical diagnosis or a percentile
                    ranking (there is no comparison group). Only you and admins can see this page.
                  </p>
                </div>

                {result.personality_scores && (
                  <div className="card card-pad">
                    <h3 className="text-[22px]">Big Five personality</h3>
                    <p className="mt-1 text-[12px] text-muted">Trait scores range from 10–50 (shown as 0–100% of that range). Low &lt;35, Medium 35–65, High &gt;65.</p>
                    <div className="mt-6 space-y-6">
                      {Object.entries(result.personality_scores).map(([trait, score]) => (
                        <div key={trait}>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                            <span className="font-semibold">{TRAIT_META[trait]?.title || trait}</span>
                            <span className="text-muted">
                              {score.sum}/50 · {Math.round(score.percent)}% · <strong className="text-ink">{score.label}</strong>
                            </span>
                          </div>
                          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-sand" role="img" aria-label={`${trait}: ${Math.round(score.percent)} percent, ${score.label}`}>
                            <div className="h-full rounded-full bg-navy transition-all" style={{ width: `${Math.max(0, Math.min(100, score.percent))}%` }} />
                          </div>
                          <p className="mt-2 text-[12px] leading-relaxed text-muted">
                            A <strong>{score.label.toLowerCase()}</strong> result: {TRAIT_META[trait]?.meaning || ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.aptitude_scores && (
                  <div className="card card-pad">
                    <h3 className="text-[22px]">Aptitude</h3>
                    <p className="mt-1 text-[12px] text-muted">1 point per correct answer, no negative marking.</p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                      {Object.entries(result.aptitude_scores.sections).map(([section, score]) => (
                        <div key={section} className="rounded-xl border border-line bg-paper/60 p-4">
                          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{SECTION_LABELS[section] || section}</p>
                          <p className="mt-2 font-serif text-[28px] leading-none">{score.correct}<span className="text-[16px] text-muted">/{score.total}</span></p>
                          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-sand">
                            <div className="h-full rounded-full bg-ember" style={{ width: `${score.percent}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 flex items-center justify-between rounded-xl bg-ink px-5 py-4 text-white">
                      <span className="text-[14px] font-semibold">Total score</span>
                      <span className="font-serif text-[28px]">{result.aptitude_scores.total.correct} / {result.aptitude_scores.total.total}</span>
                    </div>
                    {result.aptitude_scores.expired && (
                      <p className="mt-3 text-[12px] text-muted">Time expired — your saved answers were submitted automatically.</p>
                    )}
                  </div>
                )}

                <Link href="/dashboard/submit" className="btn btn-outline">Back to your biography</Link>
              </section>
            )}
          </div>
        )}
      </div>
      <SiteFooter />
    </main>
  );
}
