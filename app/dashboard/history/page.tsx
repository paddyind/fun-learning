"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  History as HistoryIcon,
  Loader2,
  Target,
  Timer,
  XCircle,
} from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import {
  getCurriculumBank,
  getCurriculumChapter,
  getQuizResult,
  listAssessments,
  listQuizResults,
  type Assessment,
  type BankQuestion,
  type CurriculumChapter,
  type QuizResult,
} from "@/lib/db";
import { LEVEL_NAMES, clampLevel } from "@/lib/adaptive";
import { formatClock } from "@/lib/mock";
import Card from "@/components/ui/Card";
import { clsx } from "@/lib/clsx";

export default function HistoryPage() {
  return (
    <Suspense fallback={null}>
      <HistoryInner />
    </Suspense>
  );
}

type Filter = "all" | "mock" | "practice";

function when(r: QuizResult): string {
  const d = r.created_at?.toDate?.();
  return d
    ? d.toLocaleString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
}

/**
 * Every school-book practice round and timed mock test, newest first, kept for
 * review later (`?assessment=ID` shows one test's attempts). `?id=RESULT`
 * opens one attempt with each question, the answer given and the right one.
 */
function HistoryInner() {
  const { activeProfile } = useActiveProfile();
  const params = useSearchParams();
  const openId = params.get("id") ?? "";
  const assessmentId = params.get("assessment") ?? "";

  const [results, setResults] = useState<QuizResult[] | null>(null);
  const [tests, setTests] = useState<Record<string, Assessment>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProfile || openId) return;
    Promise.all([
      listQuizResults(activeProfile.id),
      listAssessments(activeProfile.id),
    ])
      .then(([all, mine]) => {
        setResults(all.filter((r) => r.subject_id.startsWith("school:")));
        setTests(Object.fromEntries(mine.map((t) => [t.id, t])));
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Couldn't load your history.",
        ),
      );
  }, [activeProfile, openId]);

  if (!activeProfile) return null;
  if (openId)
    return (
      <Review resultId={openId} familyId={activeProfile.family_id ?? ""} />
    );

  const shown = (results ?? [])
    .filter(
      (r) =>
        !assessmentId ||
        r.assessment_id === assessmentId ||
        r.topic === `Test practice: ${tests[assessmentId]?.title}`,
    )
    .filter(
      (r) =>
        filter === "all" ||
        (filter === "mock" ? r.mode === "mock" : r.mode !== "mock"),
    );
  const test = assessmentId ? tests[assessmentId] : undefined;

  return (
    <main className="mx-auto max-w-2xl">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-bold text-foreground">
        <HistoryIcon className="text-brand" />{" "}
        {test ? `${test.title}: attempts` : "My history"}
      </h1>
      <p className="mt-1 text-muted">
        Every practice round and mock test, kept so you can look back at what
        you answered.
      </p>
      {assessmentId && (
        <Link
          href="/dashboard/history"
          className="mt-1 inline-block text-sm font-semibold text-brand hover:underline"
        >
          Show everything
        </Link>
      )}

      <div className="mt-4 flex flex-wrap gap-2" role="tablist">
        {(
          [
            ["all", "All"],
            ["mock", "Mock tests"],
            ["practice", "Practice"],
          ] as [Filter, string][]
        ).map(([f, label]) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={clsx(
              "min-h-[44px] rounded-full px-4 text-sm font-semibold transition",
              filter === f
                ? "bg-brand text-white"
                : "bg-surface ring-1 ring-line hover:bg-line",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-6 text-sm font-semibold text-red-500 dark:text-red-400">
          {error}
        </p>
      )}
      {results === null && !error ? (
        <p className="mt-8 flex items-center gap-2 text-muted">
          <Loader2 className="animate-spin" size={18} /> Loading your history...
        </p>
      ) : shown.length === 0 ? (
        <Card className="mt-6 text-center text-muted">
          Nothing here yet. Finish a practice round or a mock test and it shows
          up here.
        </Card>
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((r) => {
            const pct = r.total_questions
              ? Math.round((r.score / r.total_questions) * 100)
              : 0;
            const mock = r.mode === "mock";
            return (
              <li key={r.id}>
                <Link
                  href={`/dashboard/history?id=${encodeURIComponent(r.id)}`}
                  className="flex items-center justify-between gap-3 rounded-3xl bg-surface p-4 shadow-sm ring-1 ring-line transition hover:ring-brand"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs font-bold text-brand">
                      {mock ? <Timer size={14} /> : <Target size={14} />}{" "}
                      {mock ? "Mock test" : "Practice"} · {when(r)}
                    </p>
                    <p className="mt-1 truncate font-heading font-bold">
                      {r.topic.replace(/^Mock test: /, "")}
                    </p>
                    {mock && r.seconds_used != null && (
                      <p className="flex items-center gap-1 text-xs text-muted">
                        <Clock size={12} /> {formatClock(r.seconds_used)}
                        {r.seconds_allowed
                          ? ` of ${formatClock(r.seconds_allowed)}`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={clsx(
                        "font-heading text-xl font-bold",
                        pct >= 80 ? "text-xp" : "text-foreground",
                      )}
                    >
                      {r.score}/{r.total_questions}
                    </p>
                    <p className="text-xs text-muted">{pct}%</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

/** One attempt, question by question. Questions come from the chapter banks; answers given are kept since 2026-12-06. */
function Review({
  resultId,
  familyId,
}: {
  resultId: string;
  familyId: string;
}) {
  const [result, setResult] = useState<QuizResult | null>(null);
  const [questions, setQuestions] = useState<
    Record<string, BankQuestion & { chapter: string }>
  >({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const r = await getQuizResult(resultId);
      if (!r) throw new Error("This attempt wasn't found.");
      setResult(r);
      // Question ids are "<contentId>-<n>"; the chapter is "<family>__<contentId>".
      const chapterIds = Array.from(
        new Set(
          (r.answers ?? []).map(
            (a) =>
              r.chapter_id ?? `${familyId}__${a.question_id.split("-")[0]}`,
          ),
        ),
      );
      const loaded = await Promise.all(
        chapterIds.map(async (id) => {
          const [c, b] = await Promise.all([
            getCurriculumChapter(id),
            getCurriculumBank(id),
          ]);
          return { c, b };
        }),
      );
      const map: Record<string, BankQuestion & { chapter: string }> = {};
      for (const { c, b } of loaded as {
        c: CurriculumChapter | null;
        b: { questions: BankQuestion[] } | null;
      }[]) {
        for (const q of b?.questions ?? [])
          map[q.id] = { ...q, chapter: c?.chapter ?? "" };
      }
      setQuestions(map);
    })().catch((err) =>
      setError(
        err instanceof Error ? err.message : "Couldn't load this attempt.",
      ),
    );
  }, [resultId, familyId]);

  const asked = useMemo(() => result?.answers ?? [], [result]);

  if (error) {
    return (
      <main className="mx-auto max-w-2xl">
        <Card>{error}</Card>
      </main>
    );
  }
  if (!result) {
    return (
      <main className="mx-auto flex max-w-2xl items-center gap-2 py-16 text-muted">
        <Loader2 className="animate-spin" size={20} /> Loading...
      </main>
    );
  }

  const mock = result.mode === "mock";
  const back = result.assessment_id
    ? `/dashboard/history?assessment=${encodeURIComponent(result.assessment_id)}`
    : "/dashboard/history";

  return (
    <main className="mx-auto max-w-2xl">
      <Link href={back} className="text-sm font-semibold text-brand">
        ← History
      </Link>
      <Card className="mt-2">
        <p className="text-sm font-bold text-brand">
          {mock ? "Mock test" : "Practice"} · {when(result)}
        </p>
        <h1 className="mt-1 font-heading text-2xl font-bold">
          {result.topic.replace(/^Mock test: /, "")}
        </h1>
        <p className="mt-1 text-muted">
          {result.score} out of {result.total_questions}
          {mock &&
            result.seconds_used != null &&
            ` · time ${formatClock(result.seconds_used)}`}
        </p>
        {result.weak_concepts.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-sm">
            <BookOpen size={18} className="mt-0.5 shrink-0 text-brand" />
            <span>
              <span className="font-semibold">Read again:</span>{" "}
              {result.weak_concepts.join(", ")}
            </span>
          </p>
        )}
      </Card>

      <ol className="mt-4 space-y-3">
        {asked.map((a, i) => {
          const q = questions[a.question_id];
          return (
            <li
              key={`${a.question_id}-${i}`}
              className="rounded-3xl bg-surface p-4 text-sm shadow-sm ring-1 ring-line"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Question {i + 1} · {LEVEL_NAMES[clampLevel(a.level)]}
                {q?.chapter ? ` · ${q.chapter}` : ""}
              </p>
              <p className="mt-1 font-semibold">
                {q?.question ??
                  "This question has since been changed or removed."}
              </p>
              <p
                className={clsx(
                  "mt-2 flex items-start gap-1",
                  a.correct ? "text-xp" : "text-encourage",
                )}
              >
                {a.correct ? (
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                ) : (
                  <XCircle size={16} className="mt-0.5 shrink-0" />
                )}
                <span>
                  {a.given !== undefined
                    ? `Your answer: ${a.given || "(not answered)"}`
                    : a.correct
                      ? "Answered correctly"
                      : "Not right (the answer given wasn't saved for this older round)"}
                </span>
              </p>
              {q && !a.correct && (
                <>
                  <p className="mt-1">Answer: {q.correctAnswer}</p>
                  <p className="mt-1 text-muted">
                    {q.explanation}
                    {q.pages.length > 0 &&
                      ` Read again: page ${q.pages.join(", ")}.`}
                  </p>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
