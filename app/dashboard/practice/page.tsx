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
  getAssessment,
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

/** A bank question tagged with its chapter, so test practice can mix chapters. */
type PracticeQuestion = BankQuestion & { chapter_id: string };

interface Answer {
  question: PracticeQuestion;
  correct: boolean;
  given: string;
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

/**
 * Adaptive practice (lib/adaptive.ts has the rules). `?chapter=ID` practises
 * one chapter; `?assessment=ID` mixes every chapter in a test's portions that
 * has questions, and saves progress back to each chapter.
 */
function PracticeInner() {
  const { activeProfile, refreshActiveProfile } = useActiveProfile();
  const router = useRouter();
  const params = useSearchParams();
  const chapterId = params.get("chapter") ?? "";
  const assessmentId = params.get("assessment") ?? "";
  const testMode = Boolean(assessmentId);
  const backHref = testMode ? "/dashboard/assessments" : "/dashboard/books";

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [chapters, setChapters] = useState<CurriculumChapter[]>([]);
  const [pool, setPool] = useState<PracticeQuestion[] | null>(null);
  const [progress, setProgress] = useState<Record<string, ChapterProgress>>({});
  const [error, setError] = useState<string | null>(null);

  const [session, setSession] = useState<SessionState | null>(null);
  const [current, setCurrent] = useState<PracticeQuestion | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [change, setChange] = useState<LevelChange>(null);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Skill ids (s1, s2…) repeat across chapters, so key names by chapter too.
  const skillNames = useMemo(
    () => Object.fromEntries(chapters.flatMap((c) => c.skills.map((s) => [`${c.id}:${s.id}`, s.name]))),
    [chapters],
  );
  const skillName = (q: PracticeQuestion) => skillNames[`${q.chapter_id}:${q.skill_id}`] ?? "Practice";
  const total = Math.min(SESSION_LENGTH, pool?.length ?? 0);

  const seenAll = useMemo(
    () => Object.assign({}, ...Object.values(progress).map((p) => p.seen ?? {})) as Record<string, number>,
    [progress],
  );

  const begin = useCallback(
    (questions: PracticeQuestion[], prog: Record<string, ChapterProgress>, chapterIds: string[]) => {
      // Test practice starts at the lowest level among its chapters.
      const startLevel = Math.min(...chapterIds.map((id) => prog[id]?.level ?? 1));
      const start = startSession(startLevel);
      const seen = Object.assign({}, ...Object.values(prog).map((p) => p.seen ?? {})) as Record<string, number>;
      setSession(start);
      setCurrent(pickNext(questions, start, seen));
      setAnswers([]);
      setChange(null);
      setFinished(false);
      setSaveError(null);
    },
    [],
  );

  useEffect(() => {
    if (!activeProfile || (!chapterId && !assessmentId)) return;
    (async () => {
      let ids = [chapterId];
      if (testMode) {
        const test = await getAssessment(assessmentId);
        if (!test) throw new Error("This test was removed.");
        ids = test.chapter_ids;
        setTitle(test.title);
      }
      const found = (await Promise.all(ids.map(getCurriculumChapter))).filter(
        (c): c is CurriculumChapter => Boolean(c && c.question_count > 0),
      );
      if (found.length === 0) throw new Error("These chapters have no questions yet.");
      const [banks, progs] = await Promise.all([
        Promise.all(found.map((c) => getCurriculumBank(c.id))),
        Promise.all(found.map((c) => getChapterProgress(activeProfile.id, c.id))),
      ]);
      const questions = banks.flatMap((b, i) => (b?.questions ?? []).map((q) => ({ ...q, chapter_id: found[i].id })));
      const prog = Object.fromEntries(
        progs.filter((p): p is ChapterProgress => Boolean(p)).map((p) => [p.chapter_id, p]),
      );
      if (!testMode) setTitle(found[0].chapter);
      setSubtitle(testMode ? `${found.length} chapter${found.length > 1 ? "s" : ""} · ${found[0].subject}` : found[0].subject);
      setChapters(found);
      setPool(questions);
      setProgress(prog);
      begin(questions, prog, found.map((c) => c.id));
    })().catch((err) => setError(err instanceof Error ? err.message : "Couldn't load this practice."));
    // Only on first load; "Play again" calls begin() itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.id, chapterId, assessmentId]);

  const asQuizQuestion = (q: PracticeQuestion): QuizQuestion => ({
    question: q.question,
    type: q.type,
    options: q.options,
    correctAnswer: q.correctAnswer,
    acceptableKeywords: q.acceptableKeywords,
    explanation:
      q.explanation + (q.pages.length ? ` Read again: chapter page${q.pages.length > 1 ? "s" : ""} ${q.pages.join(", ")}.` : ""),
    topic: `${LEVEL_NAMES[clampLevel(q.level)]} · ${skillName(q)}`,
  });

  const handleAnswered = (correct: boolean, given: string) => {
    if (!session || !current) return;
    const result = recordAnswer(session, current.id, correct);
    setSession(result.state);
    setChange(result.change);
    if (result.change === "up") celebrate();
    setAnswers((prev) => [...prev, { question: current, correct, given }]);
  };

  const finish = async (all: Answer[], endState: SessionState) => {
    setFinished(true);
    if (!activeProfile || chapters.length === 0) return;
    setSaving(true);
    try {
      const updated: Record<string, ChapterProgress> = { ...progress };
      for (const c of chapters) {
        const mine = all.filter((a) => a.question.chapter_id === c.id);
        if (mine.length === 0) continue;
        const prev = progress[c.id];
        const seen = { ...(prev?.seen ?? {}) };
        const skillStats = { ...(prev?.skill_stats ?? {}) };
        for (const a of mine) {
          seen[a.question.id] = (seen[a.question.id] ?? 0) + 1;
          const st = skillStats[a.question.skill_id] ?? { answered: 0, correct: 0 };
          skillStats[a.question.skill_id] = { answered: st.answered + 1, correct: st.correct + (a.correct ? 1 : 0) };
        }
        const right = mine.filter((a) => a.correct);
        const next = {
          profile_id: activeProfile.id,
          chapter_id: c.id,
          // One chapter: carry the round's end level forward. Test practice
          // mixes chapters: a chapter moves up to the round's end level only
          // if it was answered right at that level, and never moves back.
          level: testMode
            ? Math.max(prev?.level ?? 1, right.some((a) => a.question.level >= endState.level) ? endState.level : 1)
            : endState.level,
          best_level: Math.max(prev?.best_level ?? 1, ...right.map((a) => a.question.level)),
          sessions: (prev?.sessions ?? 0) + 1,
          answered: (prev?.answered ?? 0) + mine.length,
          correct: (prev?.correct ?? 0) + right.length,
          last_score_pct: Math.round((right.length / mine.length) * 100),
          seen,
          skill_stats: skillStats,
        };
        await saveChapterProgress(next);
        updated[c.id] = { id: `${activeProfile.id}__${c.id}`, ...next };
      }
      setProgress(updated);

      const right = all.filter((a) => a.correct);
      await createQuizResult({
        profile_id: activeProfile.id,
        subject_id: `school:${chapters[0].subject}`,
        topic: testMode ? `Test practice: ${title}` : `${chapters[0].subject}: ${chapters[0].chapter}`,
        score: right.length,
        total_questions: all.length,
        weak_concepts: Array.from(new Set(all.filter((a) => !a.correct).map((a) => skillName(a.question)))),
        ...(testMode ? { assessment_id: assessmentId } : { chapter_id: chapters[0].id }),
        answers: all.map((a) => ({ question_id: a.question.id, level: a.question.level, correct: a.correct, given: a.given })),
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
    const next = answers.length < total ? pickNext(pool, session, seenAll) : null;
    if (next) setCurrent(next);
    else void finish(answers, session);
  };

  if (!activeProfile) return null;

  if (error) {
    return (
      <main className="mx-auto max-w-xl">
        <Card>
          <p>{error}</p>
          <Button className="mt-4" onClick={() => router.push(backHref)}>
            Go back
          </Button>
        </Card>
      </main>
    );
  }

  if (chapters.length === 0 || !pool || !session) {
    return (
      <main className="mx-auto flex max-w-xl flex-col items-center gap-3 py-16 text-muted">
        <Loader2 className="animate-spin" size={32} />
        <p className="font-heading text-lg font-semibold">Getting your questions ready...</p>
      </main>
    );
  }

  if (finished || !current) {
    const right = answers.filter((a) => a.correct).length;
    const xp = answers.filter((a) => a.correct).reduce((sum, a) => sum + xpFor(a.question.level), 0);
    const missed = Array.from(
      new Map(answers.filter((a) => !a.correct).map((a) => [`${a.question.chapter_id}:${a.question.skill_id}`, a.question])).values(),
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
                <li key={`${q.chapter_id}:${q.skill_id}`}>
                  <span className="font-semibold text-foreground">{skillName(q)}</span>
                  {testMode && ` (${chapters.find((c) => c.id === q.chapter_id)?.chapter})`}
                  {q.pages.length > 0 && ` · chapter page ${q.pages.join(", ")}`}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            className="flex-1"
            disabled={saving}
            onClick={() => begin(pool, progress, chapters.map((c) => c.id))}
          >
            Play again
          </Button>
          <Button className="flex-1" onClick={() => router.push(backHref)}>
            {testMode ? "Back to my tests" : "Back to my books"}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl">
      <Link href={backHref} className="text-sm font-semibold text-brand">
        ← {subtitle}
      </Link>
      <h1 className="mt-1 font-heading text-2xl font-bold text-foreground">{title}</h1>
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
