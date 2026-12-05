"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Library, ChevronRight, CalendarCheck } from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import { listSubjects, listQuizResults, listAssessments, daysUntil, type Subject, type QuizResult, type Assessment } from "@/lib/db";
import SubjectCard from "@/components/SubjectCard";

function computeProgress(results: QuizResult[], subjectId: string): number {
  const subjectResults = results.filter((r) => r.subject_id === subjectId).slice(0, 5);
  if (subjectResults.length === 0) return 0;
  const total = subjectResults.reduce((sum, r) => sum + r.score / r.total_questions, 0);
  return Math.round((total / subjectResults.length) * 100);
}

export default function DashboardPage() {
  const { activeProfile, loading } = useActiveProfile();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextTest, setNextTest] = useState<Assessment | null>(null);

  useEffect(() => {
    if (!activeProfile) return;
    setFetching(true);
    setError(null);
    Promise.all([listSubjects(activeProfile.id), listQuizResults(activeProfile.id)])
      .then(([subjectList, resultList]) => {
        setSubjects(subjectList);
        setResults(resultList);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your subjects."))
      .finally(() => setFetching(false));
    listAssessments(activeProfile.id)
      .then((tests) => setNextTest(tests.find((t) => daysUntil(t.date) >= 0) ?? null))
      .catch(() => setNextTest(null));
  }, [activeProfile]);

  if (loading || !activeProfile) {
    return null;
  }

  return (
    <main>
      <h1 className="font-heading text-2xl font-bold text-foreground">
        Hey {activeProfile.name}! Ready to learn? 🚀
      </h1>
      <p className="mt-1 text-muted">Pick a subject to get started.</p>

      <Link
        href="/dashboard/books"
        className="mt-6 flex min-h-[64px] items-center gap-4 rounded-3xl bg-brand p-5 text-white shadow-md transition hover:bg-brand-dark active:scale-[0.99]"
      >
        <Library size={32} />
        <div className="flex-1">
          <p className="font-heading text-lg font-bold">My school books</p>
          <p className="text-sm text-white/80">Practise chapters from your own books. It gets harder as you get better!</p>
        </div>
        <ChevronRight size={24} />
      </Link>

      <Link
        href="/dashboard/assessments"
        className="mt-3 flex min-h-[64px] items-center gap-4 rounded-3xl bg-surface p-5 text-foreground shadow-md ring-1 ring-line transition hover:ring-brand/50 active:scale-[0.99]"
      >
        <CalendarCheck size={28} className={nextTest && daysUntil(nextTest.date) <= 3 ? "text-streak" : "text-brand"} />
        <div className="flex-1">
          {nextTest ? (
            <>
              <p className="font-heading text-lg font-bold">
                {nextTest.title}:{" "}
                {daysUntil(nextTest.date) === 0
                  ? "today!"
                  : daysUntil(nextTest.date) === 1
                    ? "tomorrow"
                    : `in ${daysUntil(nextTest.date)} days`}
              </p>
              <p className="text-sm text-muted">Tap to practise the chapters in this test.</p>
            </>
          ) : (
            <>
              <p className="font-heading text-lg font-bold">My tests</p>
              <p className="text-sm text-muted">Got a test coming up? Add it and practise just its chapters.</p>
            </>
          )}
        </div>
        <ChevronRight size={24} className="text-muted" />
      </Link>

      {error ? (
        <p className="mt-8 text-sm font-semibold text-red-500 dark:text-red-400">{error}</p>
      ) : fetching ? (
        <p className="mt-8 text-muted">Loading your subjects...</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              progress={computeProgress(results, subject.id)}
              grade={activeProfile.grade}
            />
          ))}
        </div>
      )}
    </main>
  );
}
