"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import { ArrowDown, ArrowUp, BookOpen, Loader2, PartyPopper } from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import {
  addProfileXp,
  createQuizResult,
  getChapterProgress,
  getCurriculumBank,
  getCurriculumChapter,
  saveChapterProgress,
  type BankQuestion,
  type ChapterProgress,
  type CurriculumChapter,
} from "@/lib/db";
import {
  LEVEL_NAMES,
  SESSION_LENGTH,
  clampLevel,
  pickNext,
  recordAnswer,
  startSession,
  xpFor,
  type Level,
  type LevelChange,
  type SessionState,
} from "@/lib/adaptive";
import { bumpDailyStreak } from "@/lib/streak";
import type { QuizQuestion } from "@/lib/gemini";
import QuizQuestionCard from "@/components/QuizQuestionCard";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { clsx } from "@/lib/clsx";

export default function PracticePage() {
  return (
    <Suspense fallback={null}>
      <PracticeInner />
    </Suspense>
  );
}

interface Answer {
  question: BankQuestion;
  correct: boolean;
}

function celebrate() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  confetti({ particleCount: 140, spread: 100, origin: { y: 0.5 }, disableForReducedMotion: true });
}

function LevelMeter({ level }: { level: Level }) {
  return (
    <div className="flex gap-2" aria-label={`Level: ${LEVEL_NAMES[level]}`}>
      {([1, 2, 3] as Level[]).map((l) => (
        <span
          key={l}
          className={clsx(
            "flex-1 rounded-full py-1.5 text-center text-xs font-bold transition-colors duration-300",
            l === level ? "bg-brand text-white" : l < level ? "bg-brand/20 text-brand" : "bg-line text-muted",
          )}
        >
          {LEVEL_NAMES[l]}
        </span>
      ))}
    </div>
  );
}

/** Adaptive practice on one school-book chapter (lib/adaptive.ts has the rules). */
function PracticeInner() {
  const { activeProfile, refreshActiveProfile } = useActiveProfile();
  const router = useRouter();
  const chapterId = useSearchParams().get("chapter") ?? "";

  const [chapter, setChapter] = useState<CurriculumChapter | null>(null);
  const [pool, setPool] = useState<BankQuestion[] | null>(null);
  const [progress, setProgress] = useState<ChapterProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [session, setSession] = useState<SessionState | null>(null);
  const [current, setCurrent] = useState<BankQuestion | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [change, setChange] = useState<LevelChange>(null);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const skillNames = useMemo(
    () => Object.fromEntries((chapter?.skills ?? []).map((s) => [s.id, s.name])),
    [chapter],
  );
  const total = Math.min(SESSION_LENGTH, pool?.length ?? 0);

  const begin = useCallback((questions: BankQuestion[], prog: ChapterProgress | null) => {
    const start = startSession(prog?.level ?? 1);
    setSession(start);
    setCurrent(pickNext(questions, start, prog?.seen ?? {}));
    setAnswers([]);
    setChange(null);
    setFinished(false);
    setSaveError(null);
  }, []);

  useEffect(() => {
    if (!activeProfile || !chapterId) return;
    Promise.all([
      getCurriculumChapter(chapterId),
      getCurriculumBank(chapterId),
      getChapterProgress(activeProfile.id, chapterId),
    ])
      .then(([ch, bank, prog]) => {
        if (!ch || !bank || bank.questions.length === 0) {
          setError("This chapter has no questions yet.");
          return;
        }
        setChapter(ch);
        setPool(bank.questions);
        setProgress(prog);
        begin(bank.questions, prog);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load this chapter."));
    // Only on first load; "Play again" calls begin() itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.id, chapterId]);

  const asQuizQuestion = (q: BankQuestion): QuizQuestion => ({
    question: q.question,
    type: q.type,
    options: q.options,
    correctAnswer: q.correctAnswer,
    acceptableKeywords: q.acceptableKeywords,
    explanation:
      q.explanation + (q.pages.length ? ` Read again: chapter page${q.pages.length > 1 ? "s" : ""} ${q.pages.join(", ")}.` : ""),
    topic: `${LEVEL_NAMES[clampLevel(q.level)]} · ${skillNames[q.skill_id] ?? "Practice"}`,
  });

  const handleAnswered = (correct: boolean) => {
    if (!session || !current) return;
    const result = recordAnswer(session, current.id, correct);
    setSession(result.state);
    setChange(result.change);
    if (result.change === "up") celebrate();
    setAnswers((prev) => [...prev, { question: current, correct }]);
  };

  const finish = async (all: Answer[], endState: SessionState) => {
    setFinished(true);
    if (!activeProfile || !chapter) return;
    setSaving(true);
    try {
      const right = all.filter((a) => a.correct);
      const seen = { ...(progress?.seen ?? {}) };
      const skillStats = { ...(progress?.skill_stats ?? {}) };
      for (const a of all) {
        seen[a.question.id] = (seen[a.question.id] ?? 0) + 1;
        const s = skillStats[a.question.skill_id] ?? { answered: 0, correct: 0 };
        skillStats[a.question.skill_id] = { answered: s.answered + 1, correct: s.correct + (a.correct ? 1 : 0) };
      }
      const pct = all.length ? Math.round((right.length / all.length) * 100) : 0;
      const next = {
        profile_id: activeProfile.id,
        chapter_id: chapter.id,
        level: endState.level,
        best_level: Math.max(progress?.best_level ?? 1, ...all.filter((a) => a.correct).map((a) => a.question.level)),
        sessions: (progress?.sessions ?? 0) + 1,
        answered: (progress?.answered ?? 0) + all.length,
        correct: (progress?.correct ?? 0) + right.length,
        last_score_pct: pct,
        seen,
        skill_stats: skillStats,
      };
      await saveChapterProgress(next);
      setProgress({ id: `${activeProfile.id}__${chapter.id}`, ...next });

      await createQuizResult({
        profile_id: activeProfile.id,
        subject_id: `school:${chapter.subject}`,
        topic: `${chapter.subject}: ${chapter.chapter}`,
        score: right.length,
        total_questions: all.length,
        weak_concepts: Array.from(
          new Set(all.filter((a) => !a.correct).map((a) => skillNames[a.question.skill_id] ?? a.question.skill_id)),
        ),
        chapter_id: chapter.id,
        answers: all.map((a) => ({ question_id: a.question.id, level: a.question.level, correct: a.correct })),
      });
      await addProfileXp(activeProfile.id, right.reduce((sum, a) => sum + xpFor(a.question.level), 0));
      await bumpDailyStreak(activeProfile);
      await refreshActiveProfile();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Couldn't save your progress.");
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (!pool || !session) return;
    setChange(null);
    const next = answers.length < total ? pickNext(pool, session, progress?.seen ?? {}) : null;
    if (next) setCurrent(next);
    else void finish(answers, session);
  };

  if (!activeProfile) return null;

  if (error) {
    return (
      <main className="mx-auto max-w-xl">
        <Card>
          <p>{error}</p>
          <Button className="mt-4" onClick={() => router.push("/dashboard/books")}>
            Back to my books
          </Button>
        </Card>
      </main>
    );
  }

  if (!chapter || !pool || !session) {
    return (
      <main className="mx-auto flex max-w-xl flex-col items-center gap-3 py-16 text-muted">
        <Loader2 className="animate-spin" size={32} />
        <p className="font-heading text-lg font-semibold">Opening your chapter...</p>
      </main>
    );
  }

  if (finished || !current) {
    const right = answers.filter((a) => a.correct).length;
    const xp = answers.filter((a) => a.correct).reduce((sum, a) => sum + xpFor(a.question.level), 0);
    const missed = Array.from(
      new Map(answers.filter((a) => !a.correct).map((a) => [a.question.skill_id, a.question])).values(),
    );
    return (
      <main className="mx-auto max-w-xl">
        <Card className="text-center">
          <PartyPopper className="mx-auto text-brand" size={40} />
          <h1 className="mt-2 font-heading text-2xl font-bold">
            You got {right} out of {answers.length}!
          </h1>
          <p className="mt-1 font-semibold text-xp">+{xp} XP</p>
          <p className="mt-3 text-muted">Next time you start at:</p>
          <div className="mx-auto mt-2 max-w-xs">
            <LevelMeter level={session.level} />
          </div>
          <p className="mt-3 text-sm text-muted">
            {saving ? "Saving your progress..." : saveError ? saveError : "Progress saved!"}
          </p>
        </Card>

        {missed.length > 0 && (
          <Card className="mt-4">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
              <BookOpen size={20} className="text-brand" /> Read these again
            </h2>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {missed.map((q) => (
                <li key={q.skill_id}>
                  <span className="font-semibold text-foreground">{skillNames[q.skill_id] ?? q.skill_id}</span>
                  {q.pages.length > 0 && ` · chapter page ${q.pages.join(", ")}`}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button variant="secondary" className="flex-1" disabled={saving} onClick={() => begin(pool, progress)}>
            Play again
          </Button>
          <Button className="flex-1" onClick={() => router.push("/dashboard/books")}>
            Back to my books
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl">
      <Link href="/dashboard/books" className="text-sm font-semibold text-brand">
        ← {chapter.subject}
      </Link>
      <h1 className="mt-1 font-heading text-2xl font-bold text-foreground">{chapter.chapter}</h1>
      <div className="mt-3">
        <LevelMeter level={session.level} />
      </div>

      {change && (
        <div
          className={clsx(
            "mt-3 flex items-center gap-2 rounded-2xl px-4 py-3 font-heading font-bold",
            change === "up" ? "bg-xp/15 text-xp" : "bg-encourage/10 text-encourage",
          )}
          role="status"
        >
          {change === "up" ? <ArrowUp size={20} /> : <ArrowDown size={20} />}
          {change === "up"
            ? `Level up! Next: ${LEVEL_NAMES[session.level]}`
            : `Let's practise at ${LEVEL_NAMES[session.level]} for a bit. You've got this!`}
        </div>
      )}

      <div className="mt-4">
        <QuizQuestionCard
          key={current.id}
          question={asQuizQuestion(current)}
          index={answers.length - (answers.at(-1)?.question.id === current.id ? 1 : 0)}
          total={total}
          onAnswered={handleAnswered}
          onNext={handleNext}
        />
      </div>
    </main>
  );
}
