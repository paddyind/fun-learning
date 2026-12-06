"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Atom,
  BookOpen,
  Calculator,
  Cpu,
  FlaskConical,
  Globe2,
  Landmark,
  Languages,
  Leaf,
  Library,
  Map as MapIcon,
  Monitor,
  Play,
  type LucideIcon,
} from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import {
  gradeNumber,
  listChapterProgress,
  listCurriculumChapters,
  type ChapterProgress,
  type CurriculumChapter,
} from "@/lib/db";
import { LEVEL_NAMES, MASTERY_LABELS, clampLevel, masteryOf, type Mastery } from "@/lib/adaptive";
import Card from "@/components/ui/Card";
import { clsx } from "@/lib/clsx";

const SUBJECT_ICONS: Record<string, LucideIcon> = {
  Mathematics: Calculator,
  English: BookOpen,
  Science: FlaskConical,
  "Global Perspectives": Globe2,
  Hindi: Languages,
  Technology: Monitor,
  Physics: Atom,
  Chemistry: FlaskConical,
  Biology: Leaf,
  History: Landmark,
  Geography: MapIcon,
  Computing: Cpu,
  French: Languages,
};

const MASTERY_STYLES: Record<Mastery, string> = {
  new: "bg-line text-muted",
  practising: "bg-streak/15 text-streak",
  strong: "bg-xp/15 text-xp",
};

/** The student's own school books (docs/curriculum-sources.md), chapter by chapter. */
export default function SchoolBooksPage() {
  const { activeProfile } = useActiveProfile();
  const [chapters, setChapters] = useState<CurriculumChapter[] | null>(null);
  const [progress, setProgress] = useState<Record<string, ChapterProgress>>({});
  const [subject, setSubject] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProfile) return;
    if (!activeProfile.family_id) {
      setChapters([]);
      return;
    }
    Promise.all([
      listCurriculumChapters(activeProfile.family_id, gradeNumber(activeProfile.grade)),
      listChapterProgress(activeProfile.id),
    ])
      .then(([list, prog]) => {
        setChapters(list);
        setProgress(Object.fromEntries(prog.map((p) => [p.chapter_id, p])));
        setSubject((current) => current ?? list[0]?.subject ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your school books."));
  }, [activeProfile]);

  const subjects = useMemo(() => Array.from(new Set((chapters ?? []).map((c) => c.subject))), [chapters]);
  const shown = (chapters ?? [])
    .filter((c) => c.subject === subject)
    .sort((a, b) => Number(b.question_count > 0) - Number(a.question_count > 0) || a.order - b.order);

  if (!activeProfile) return null;

  return (
    <main>
      <h1 className="font-heading text-2xl font-bold text-foreground">My school books</h1>
      <p className="mt-1 text-muted">
        Pick a chapter. Questions get harder as you get them right!{" "}
        <Link href="/dashboard/assessments" className="font-semibold text-brand hover:underline">
          Got a test? Add it here.
        </Link>
      </p>

      {error ? (
        <p className="mt-8 text-sm font-semibold text-red-500 dark:text-red-400">{error}</p>
      ) : chapters === null ? (
        <p className="mt-8 text-muted">Loading your books...</p>
      ) : chapters.length === 0 ? (
        <Card className="mt-6 text-center">
          <Library className="mx-auto text-brand" size={40} />
          <h2 className="mt-2 font-heading text-xl font-bold">Your books aren&apos;t here yet</h2>
          <p className="mt-1 text-sm text-muted">
            {activeProfile.family_id
              ? "Ask a parent to set up your school books."
              : "Ask a parent for the family code, then enter it on the Family page."}
          </p>
          <Link href="/help#school-books" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
            How parents set up the books
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-2" role="tablist">
            {subjects.map((s) => {
              const Icon = SUBJECT_ICONS[s] ?? BookOpen;
              return (
                <button
                  key={s}
                  role="tab"
                  aria-selected={s === subject}
                  onClick={() => setSubject(s)}
                  className={clsx(
                    "flex min-h-[48px] items-center gap-2 rounded-full px-5 font-heading font-semibold transition active:scale-95",
                    s === subject ? "bg-brand text-white" : "bg-surface text-foreground ring-1 ring-line hover:bg-line",
                  )}
                >
                  <Icon size={18} /> {s}
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => {
              const p = progress[c.id] ?? null;
              const mastery = masteryOf(p);
              const ready = c.question_count > 0;
              const body = (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted">Chapter {c.order}</span>
                    {ready ? (
                      <span className={clsx("rounded-full px-3 py-1 text-xs font-bold", MASTERY_STYLES[mastery])}>
                        {MASTERY_LABELS[mastery]}
                      </span>
                    ) : (
                      <span className="rounded-full bg-line px-3 py-1 text-xs font-bold text-muted">Coming soon</span>
                    )}
                  </div>
                  <h2 className="mt-2 font-heading text-lg font-bold text-foreground">{c.chapter}</h2>
                  {ready ? (
                    <>
                      <p className="mt-1 line-clamp-2 text-sm text-muted">{c.summary}</p>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-sm text-muted">
                          {p ? `Next: ${LEVEL_NAMES[clampLevel(p.level)]}` : `${c.question_count} questions`}
                        </span>
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white transition group-hover:scale-105">
                          <Play size={20} />
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-muted">Questions for this chapter aren&apos;t ready yet.</p>
                  )}
                </>
              );
              return ready ? (
                <Link
                  key={c.id}
                  href={`/dashboard/practice?chapter=${encodeURIComponent(c.id)}`}
                  className="group rounded-3xl bg-surface p-5 shadow-md ring-1 ring-line transition hover:ring-brand/50 active:scale-[0.99]"
                >
                  {body}
                </Link>
              ) : (
                <div key={c.id} className="rounded-3xl bg-surface/60 p-5 ring-1 ring-line">
                  {body}
                </div>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
