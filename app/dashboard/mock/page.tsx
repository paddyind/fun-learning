"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Send,
  Timer,
  XCircle,
} from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import {
  addProfileXp,
  createQuizResult,
  getAssessment,
  getCurriculumBank,
  getCurriculumChapter,
  listQuizResults,
  type Assessment,
  type BankQuestion,
  type CurriculumChapter,
} from "@/lib/db";
import { LEVEL_NAMES, clampLevel, xpFor } from "@/lib/adaptive";
import {
  MOCK_MINUTE_CHOICES,
  MOCK_QUESTION_CHOICES,
  formatClock,
  isAnswerCorrect,
  pickMockQuestions,
  scoreMock,
  secondsLeft,
  shuffleOptions,
  suggestedMinutes,
  type MockScore,
} from "@/lib/mock";
import { bumpDailyStreak } from "@/lib/streak";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { clsx } from "@/lib/clsx";

export default function MockPage() {
  return (
    <Suspense fallback={null}>
      <MockInner />
    </Suspense>
  );
}

type MockQuestion = BankQuestion & { chapter_id: string };

/** Kept on this device so a reload or a dropped Wi-Fi doesn't lose the attempt. */
interface Saved {
  startedAt: number;
  minutes: number;
  /** The paper, in order: picked once at the start, so a reload shows the same questions. */
  ids: string[];
  answers: Record<string, string>;
}

const storageKey = (profileId: string, assessmentId: string) =>
  `fl-mock:${profileId}:${assessmentId}`;

function readSaved(key: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(key);
    const saved = raw ? (JSON.parse(raw) as Saved) : null;
    return saved && Array.isArray(saved.ids) ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Timed mock test for one test's portions (`?assessment=ID`), only shown when
 * the student or a parent added a mock to that test. No hints while it runs;
 * answers can be changed; it hands itself in when time runs out. It doesn't
 * change chapter levels: that stays practice's job.
 */
function MockInner() {
  const { activeProfile, refreshActiveProfile } = useActiveProfile();
  const router = useRouter();
  const assessmentId = useSearchParams().get("assessment") ?? "";

  const [test, setTest] = useState<Assessment | null>(null);
  const [chapters, setChapters] = useState<CurriculumChapter[]>([]);
  const [pool, setPool] = useState<MockQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [saved, setSaved] = useState<Saved | null>(null);
  /** Question ids from earlier attempts at this test, so a retry gets new ones. */
  const [usedBefore, setUsedBefore] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [count, setCount] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [result, setResult] = useState<{
    score: MockScore;
    secondsUsed: number;
    answers: Record<string, string>;
    paper: MockQuestion[];
    secondsAllowed: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submitted = useRef(false);

  const key = activeProfile ? storageKey(activeProfile.id, assessmentId) : "";

  useEffect(() => {
    if (!activeProfile || !assessmentId) return;
    (async () => {
      const t = await getAssessment(assessmentId);
      if (!t) throw new Error("This test was removed.");
      if (!t.mock)
        throw new Error(
          "This test has no timed mock test. You can add one on My tests.",
        );
      const found = (
        await Promise.all(t.chapter_ids.map(getCurriculumChapter))
      ).filter((c): c is CurriculumChapter =>
        Boolean(c && c.question_count > 0),
      );
      if (found.length === 0)
        throw new Error("These chapters have no questions yet.");
      const [banks, results] = await Promise.all([
        Promise.all(found.map((c) => getCurriculumBank(c.id))),
        listQuizResults(activeProfile.id),
      ]);
      const earlier = results.filter(
        (r) => r.mode === "mock" && r.assessment_id === t.id,
      );
      setUsedBefore(
        earlier.flatMap((r) => (r.answers ?? []).map((a) => a.question_id)),
      );
      setAttempts(earlier.length);
      setCount(t.mock.questions);
      setMinutes(t.mock.minutes);
      setTest(t);
      setChapters(found);
      setPool(
        banks.flatMap((b, i) =>
          (b?.questions ?? []).map((q) => ({ ...q, chapter_id: found[i].id })),
        ),
      );
      setSaved(readSaved(storageKey(activeProfile.id, assessmentId)));
    })().catch((err) =>
      setError(
        err instanceof Error ? err.message : "Couldn't load this mock test.",
      ),
    );
  }, [activeProfile, assessmentId]);

  // The paper and each question's option order (shuffled per attempt).
  const paper = useMemo(() => {
    if (!pool || !saved) return [];
    const byId = new Map(pool.map((q) => [q.id, q]));
    return saved.ids
      .map((id) => byId.get(id))
      .filter((q): q is MockQuestion => Boolean(q))
      .map((q) => ({
        ...q,
        options: shuffleOptions(q.options, saved.startedAt, q.id),
      }));
  }, [pool, saved]);

  const persist = useCallback(
    (next: Saved | null) => {
      setSaved(next);
      if (!key) return;
      if (next) window.localStorage.setItem(key, JSON.stringify(next));
      else window.localStorage.removeItem(key);
    },
    [key],
  );

  const submit = useCallback(async () => {
    if (
      !saved ||
      !activeProfile ||
      !test ||
      submitted.current ||
      paper.length === 0
    )
      return;
    submitted.current = true;
    const answers = saved.answers;
    const score = scoreMock(paper, answers);
    const secondsUsed = Math.min(
      saved.minutes * 60,
      Math.round((Date.now() - saved.startedAt) / 1000),
    );
    setResult({
      score,
      secondsUsed,
      answers,
      paper,
      secondsAllowed: saved.minutes * 60,
    });
    persist(null);
    setSaving(true);
    try {
      const marked = paper.map((q) => ({
        q,
        ok: isAnswerCorrect(q, answers[q.id] ?? ""),
      }));
      const skillName = (q: MockQuestion) =>
        chapters
          .find((c) => c.id === q.chapter_id)
          ?.skills.find((s) => s.id === q.skill_id)?.name ?? "Practice";
      await createQuizResult({
        profile_id: activeProfile.id,
        subject_id: `school:${test.subject}`,
        topic: `Mock test: ${test.title}`,
        score: score.right,
        total_questions: score.total,
        weak_concepts: Array.from(
          new Set(marked.filter((m) => !m.ok).map((m) => skillName(m.q))),
        ),
        answers: marked.map((m) => ({
          question_id: m.q.id,
          level: m.q.level,
          correct: m.ok,
          given: (answers[m.q.id] ?? "").trim(),
        })),
        mode: "mock",
        assessment_id: test.id,
        seconds_used: secondsUsed,
        seconds_allowed: saved.minutes * 60,
      });
      await addProfileXp(
        activeProfile.id,
        marked
          .filter((m) => m.ok)
          .reduce((sum, m) => sum + xpFor(m.q.level), 0),
      );
      await bumpDailyStreak(activeProfile);
      await refreshActiveProfile();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Couldn't save your result.",
      );
    } finally {
      setSaving(false);
    }
  }, [
    saved,
    activeProfile,
    test,
    paper,
    chapters,
    persist,
    refreshActiveProfile,
  ]);

  // Clock: tick every second while running; hand in at zero (also after a reload past the end).
  const left = saved ? secondsLeft(saved.startedAt, saved.minutes, now) : 0;
  useEffect(() => {
    if (!saved || result) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [saved, result]);
  useEffect(() => {
    if (saved && !result && paper.length > 0 && left === 0) void submit();
  }, [left, saved, result, paper.length, submit]);

  if (!activeProfile) return null;

  if (error) {
    return (
      <main className="mx-auto max-w-xl">
        <Card>
          <p>{error}</p>
          <Button
            className="mt-4"
            onClick={() => router.push("/dashboard/assessments")}
          >
            Back to my tests
          </Button>
        </Card>
      </main>
    );
  }

  if (!test || !pool) {
    return (
      <main className="mx-auto flex max-w-xl flex-col items-center gap-3 py-16 text-muted">
        <Loader2 className="animate-spin" size={32} />
        <p className="font-heading text-lg font-semibold">
          Getting your mock test ready...
        </p>
      </main>
    );
  }

  const settings = test.mock!;
  const chapterName = (id: string) =>
    chapters.find((c) => c.id === id)?.chapter ?? "";

  // ---------- results ----------
  if (result) {
    const { score, secondsUsed, answers, paper: marked } = result;
    return (
      <main className="mx-auto max-w-2xl">
        <Card className="text-center">
          <Timer className="mx-auto text-brand" size={40} />
          <h1 className="mt-2 font-heading text-2xl font-bold">
            {score.right} out of {score.total} ({score.pct}%)
          </h1>
          <p className="mt-1 text-muted">
            Time used {formatClock(secondsUsed)} of{" "}
            {formatClock(result.secondsAllowed)}
            {score.unanswered > 0 && ` · ${score.unanswered} not answered`}
          </p>
          <p className="mt-3 text-sm text-muted">
            {saving ? "Saving your result..." : (saveError ?? "Result saved.")}
          </p>
        </Card>

        <Card className="mt-4">
          <h2 className="font-heading text-lg font-bold">By chapter</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {Object.entries(score.byChapter).map(([id, c]) => (
              <li key={id} className="flex justify-between gap-3">
                <span>{chapterName(id)}</span>
                <span
                  className={clsx(
                    "font-semibold",
                    c.right / c.total >= 0.8 ? "text-xp" : "text-muted",
                  )}
                >
                  {c.right}/{c.total}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="mt-4">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
            <BookOpen size={20} className="text-brand" /> Check your answers
          </h2>
          <ol className="mt-3 space-y-4">
            {marked.map((q, i) => {
              const given = answers[q.id] ?? "";
              const ok = isAnswerCorrect(q, given);
              return (
                <li
                  key={q.id}
                  className="border-t border-line pt-3 text-sm first:border-0 first:pt-0"
                >
                  <p className="font-semibold">
                    {i + 1}. {q.question}
                  </p>
                  <p
                    className={clsx(
                      "mt-1 flex items-start gap-1",
                      ok ? "text-xp" : "text-encourage",
                    )}
                  >
                    {ok ? (
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                    ) : (
                      <XCircle size={16} className="mt-0.5 shrink-0" />
                    )}
                    <span>Your answer: {given.trim() || "(not answered)"}</span>
                  </p>
                  {!ok && <p className="mt-1">Answer: {q.correctAnswer}</p>}
                  {!ok && (
                    <p className="mt-1 text-muted">
                      {q.explanation}
                      {q.pages.length > 0 &&
                        ` Read again: ${chapterName(q.chapter_id)}, page ${q.pages.join(", ")}.`}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link
            href={`/dashboard/history?assessment=${encodeURIComponent(test.id)}`}
            className="flex min-h-[56px] flex-1 items-center justify-center rounded-2xl border-2 border-brand bg-surface px-6 font-semibold text-brand transition hover:bg-brand-light/10"
          >
            All attempts
          </Link>
          <Link
            href={`/dashboard/practice?assessment=${encodeURIComponent(test.id)}`}
            className="flex min-h-[56px] flex-1 items-center justify-center rounded-2xl border-2 border-brand bg-surface px-6 font-semibold text-brand transition hover:bg-brand-light/10"
          >
            Practise these chapters
          </Link>
          <Button
            className="flex-1"
            onClick={() => router.push("/dashboard/assessments")}
          >
            Back to my tests
          </Button>
        </div>
      </main>
    );
  }

  // ---------- before starting ----------
  if (!saved) {
    const choices = Array.from(
      new Set([
        ...MOCK_QUESTION_CHOICES.filter((n) => n <= pool.length),
        Math.min(settings.questions, pool.length),
      ]),
    ).sort((x, y) => x - y);
    const fresh = pool.filter((q) => !usedBefore.includes(q.id)).length;
    const pill = (on: boolean) =>
      clsx(
        "min-h-[44px] min-w-[52px] rounded-full px-4 text-sm font-semibold transition",
        on
          ? "bg-brand text-white"
          : "bg-surface ring-1 ring-line hover:bg-line",
      );
    return (
      <main className="mx-auto max-w-xl">
        <Link
          href="/dashboard/assessments"
          className="text-sm font-semibold text-brand"
        >
          ← My tests
        </Link>
        <Card className="mt-2">
          <p className="text-sm font-bold text-brand">
            Timed mock test{attempts > 0 ? ` · attempt ${attempts + 1}` : ""}
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold">{test.title}</h1>
          <p className="mt-1 text-muted">
            {chapters.length} chapter{chapters.length > 1 ? "s" : ""}:{" "}
            {chapters.map((c) => c.chapter).join(", ")}
          </p>

          <p className="mt-4 text-sm font-semibold">How many questions?</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {choices.map((n) => (
              <button
                key={n}
                aria-label={`${n} questions`}
                aria-pressed={n === count}
                className={pill(n === count)}
                onClick={() => {
                  setCount(n);
                  setMinutes(suggestedMinutes(n));
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm font-semibold">Minutes</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {MOCK_MINUTE_CHOICES.map((m) => (
              <button
                key={m}
                aria-label={`${m} minutes`}
                aria-pressed={m === minutes}
                className={pill(m === minutes)}
                onClick={() => setMinutes(m)}
              >
                {m}
              </button>
            ))}
          </div>

          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Like the real test: no hints until you hand it in.</li>
            <li>Go back and change any answer before time runs out.</li>
            <li>It hands itself in when the timer reaches zero.</li>
            {attempts > 0 && (
              <li>
                {fresh >= count
                  ? "New questions this time: none from your earlier attempts."
                  : `${fresh} new question${fresh === 1 ? "" : "s"} left; the rest come back from earlier attempts, in a new order.`}
              </li>
            )}
          </ul>
          <Button
            className="mt-5 flex w-full items-center justify-center gap-2"
            disabled={count === 0 || minutes === 0}
            onClick={() => {
              const startedAt = Date.now();
              submitted.current = false;
              setIndex(0);
              setNow(startedAt);
              const ids = pickMockQuestions(
                pool,
                count,
                startedAt,
                usedBefore,
              ).map((q) => q.id);
              persist({ startedAt, minutes, ids, answers: {} });
            }}
          >
            <Clock size={20} /> Start the clock
          </Button>
          {attempts > 0 && (
            <Link
              href={`/dashboard/history?assessment=${encodeURIComponent(test.id)}`}
              className="mt-3 block text-center text-sm font-semibold text-brand hover:underline"
            >
              See your {attempts} earlier attempt{attempts > 1 ? "s" : ""}
            </Link>
          )}
        </Card>
      </main>
    );
  }

  // ---------- running ----------
  const q = paper[Math.min(index, paper.length - 1)];
  if (!q) return null;
  const answered = paper.filter(
    (p) => (saved.answers[p.id] ?? "").trim() !== "",
  ).length;
  const setAnswer = (value: string) =>
    persist({ ...saved, answers: { ...saved.answers, [q.id]: value } });
  const handIn = () => {
    const missing = paper.length - answered;
    if (
      missing > 0 &&
      !window.confirm(
        `${missing} question${missing > 1 ? "s are" : " is"} not answered. Hand in anyway?`,
      )
    )
      return;
    void submit();
  };

  return (
    <main className="mx-auto max-w-xl">
      <div className="sticky top-0 z-10 -mx-2 flex items-center justify-between gap-3 rounded-b-2xl bg-background/95 px-2 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="truncate font-heading font-bold">{test.title}</p>
          <p className="text-xs text-muted">
            {answered} of {paper.length} answered
          </p>
        </div>
        <div
          role="timer"
          aria-label={`Time left ${formatClock(left)}`}
          className={clsx(
            "flex items-center gap-1 rounded-full px-4 py-2 font-heading text-lg font-bold tabular-nums",
            left <= 60
              ? "bg-red-500/15 text-red-600 dark:text-red-400"
              : left <= 300
                ? "bg-streak/15 text-streak"
                : "bg-brand/10 text-brand",
          )}
        >
          <Clock size={18} /> {formatClock(left)}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2" aria-label="Questions">
        {paper.map((p, i) => (
          <button
            key={p.id}
            onClick={() => setIndex(i)}
            aria-label={`Question ${i + 1}${(saved.answers[p.id] ?? "").trim() ? ", answered" : ""}`}
            aria-current={i === index}
            className={clsx(
              "h-11 w-11 rounded-full text-sm font-bold transition",
              i === index
                ? "bg-brand text-white"
                : (saved.answers[p.id] ?? "").trim()
                  ? "bg-brand/20 text-brand"
                  : "bg-surface text-muted ring-1 ring-line",
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <Card className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Question {index + 1} of {paper.length} ·{" "}
          {LEVEL_NAMES[clampLevel(q.level)]}
        </p>
        <h2 className="mt-2 font-body text-lg font-semibold">{q.question}</h2>
        {q.type === "mcq" ? (
          <div className="mt-4 grid gap-3">
            {q.options.map((opt) => {
              const on = saved.answers[q.id] === opt;
              return (
                <button
                  key={opt}
                  onClick={() => setAnswer(opt)}
                  aria-pressed={on}
                  className={clsx(
                    "min-h-[56px] rounded-2xl border-2 px-4 py-3 text-left font-body transition",
                    on
                      ? "border-brand bg-brand-light/10 font-semibold"
                      : "border-line-strong hover:border-brand/50",
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : (
          <input
            value={saved.answers[q.id] ?? ""}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your answer"
            className="mt-4 min-h-[56px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 font-body focus:border-brand focus:outline-none"
          />
        )}
      </Card>

      <div className="mt-4 flex gap-3">
        <Button
          variant="ghost"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
          className="flex items-center gap-1"
        >
          <ChevronLeft size={20} /> Back
        </Button>
        {index < paper.length - 1 ? (
          <Button
            className="ml-auto flex items-center gap-1"
            onClick={() => setIndex((i) => i + 1)}
          >
            Next <ChevronRight size={20} />
          </Button>
        ) : (
          <Button className="ml-auto flex items-center gap-2" onClick={handIn}>
            <Send size={18} /> Hand in
          </Button>
        )}
      </div>
      {index < paper.length - 1 && (
        <button
          onClick={handIn}
          className="mt-6 w-full text-center text-sm font-semibold text-muted hover:text-brand"
        >
          Finished early? Hand in now
        </button>
      )}
    </main>
  );
}
