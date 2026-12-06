"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  ClipboardList,
  History,
  Plus,
  Target,
  Timer,
  Trash2,
} from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import {
  createAssessment,
  daysUntil,
  deleteAssessment,
  gradeNumber,
  listAssessments,
  listChapterProgress,
  listCurriculumChapters,
  listQuizResults,
  setAssessmentMock,
  type Assessment,
  type ChapterProgress,
  type CurriculumChapter,
} from "@/lib/db";
import { MASTERY_LABELS, masteryOf, readinessOf } from "@/lib/adaptive";
import { guessSubject, matchPortions } from "@/lib/portions";
import {
  MOCK_MINUTE_CHOICES,
  MOCK_QUESTION_CHOICES,
  suggestedMinutes,
  type MockSettings,
} from "@/lib/mock";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import ProgressBar from "@/components/ui/ProgressBar";
import { clsx } from "@/lib/clsx";

function whenLabel(days: number): string {
  if (days === 0) return "Today!";
  if (days === 1) return "Tomorrow";
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} ago`;
  return `In ${days} days`;
}

/** Upcoming tests and their portions; "Practise for this test" mixes the chapters. */
export default function AssessmentsPage() {
  const { activeProfile, appUser } = useActiveProfile();
  const [chapters, setChapters] = useState<CurriculumChapter[]>([]);
  const [progress, setProgress] = useState<Record<string, ChapterProgress>>({});
  const [tests, setTests] = useState<Assessment[] | null>(null);
  /** Latest mock result per test: "12/20". */
  const [lastMock, setLastMock] = useState<Record<string, string>>({});
  /** Finished rounds and mocks per test, for the History link. */
  const [attemptCount, setAttemptCount] = useState<Record<string, number>>({});
  const [portions, setPortions] = useState("");
  const [portionsNote, setPortionsNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  // form
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!activeProfile) return;
    try {
      const [list, prog, mine] = await Promise.all([
        activeProfile.family_id
          ? listCurriculumChapters(
              activeProfile.family_id,
              gradeNumber(activeProfile.grade),
            )
          : Promise.resolve([]),
        listChapterProgress(activeProfile.id),
        listAssessments(activeProfile.id),
      ]);
      setChapters(list);
      setProgress(Object.fromEntries(prog.map((p) => [p.chapter_id, p])));
      setTests(mine);
      const results = mine.length
        ? await listQuizResults(activeProfile.id)
        : [];
      const latest: Record<string, string> = {};
      const counts: Record<string, number> = {};
      for (const r of results) {
        if (!r.assessment_id) continue;
        counts[r.assessment_id] = (counts[r.assessment_id] ?? 0) + 1;
        if (r.mode === "mock" && !latest[r.assessment_id])
          latest[r.assessment_id] = `${r.score}/${r.total_questions}`;
      }
      setLastMock(latest);
      setAttemptCount(counts);
      setSubject((s) => s || list[0]?.subject || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't load your tests.",
      );
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.id]);

  const byId = useMemo(
    () => Object.fromEntries(chapters.map((c) => [c.id, c])),
    [chapters],
  );
  const subjects = useMemo(
    () => Array.from(new Set(chapters.map((c) => c.subject))),
    [chapters],
  );
  const subjectChapters = chapters.filter((c) => c.subject === subject);

  /** Tick the chapters the pasted portions mention (and switch subject if it names another). */
  const findChapters = () => {
    const forMatch = chapters.map((c) => ({
      id: c.id,
      subject: c.subject,
      chapter: c.chapter,
      order: c.order,
    }));
    const s = guessSubject(portions, forMatch) ?? subject;
    const ids = matchPortions(
      portions,
      forMatch.filter((c) => c.subject === s),
    );
    setSubject(s);
    setPicked(ids);
    if (!notes.trim()) setNotes(portions.trim().slice(0, 500));
    setPortionsNote(
      ids.length
        ? `Ticked ${ids.length} chapter${ids.length > 1 ? "s" : ""} in ${s}. Check them below and add or remove any.`
        : 'No chapters matched. Tick them below, or write the chapter names or numbers (for example "Ch 2, Ch 5").',
    );
  };

  const save = async () => {
    if (
      !activeProfile ||
      !appUser ||
      !title.trim() ||
      !date ||
      picked.length === 0
    )
      return;
    setSaving(true);
    try {
      await createAssessment({
        profile_id: activeProfile.id,
        title: title.trim(),
        subject,
        date,
        chapter_ids: picked,
        notes: notes.trim(),
        created_by: appUser.id,
      });
      setAdding(false);
      setPortions("");
      setPortionsNote(null);
      setTitle("");
      setDate("");
      setPicked([]);
      setNotes("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the test.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: Assessment) => {
    if (!window.confirm(`Remove "${t.title}"?`)) return;
    await deleteAssessment(t.id);
    await load();
  };

  if (!activeProfile) return null;

  const upcoming = (tests ?? []).filter((t) => daysUntil(t.date) >= 0);
  const past = (tests ?? []).filter((t) => daysUntil(t.date) < 0).reverse();

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">
            My tests
          </h1>
          <p className="mt-1 text-muted">
            Add a test and its chapters, then practise just those.
          </p>
        </div>
        {!adding && chapters.length > 0 && (
          <Button
            onClick={() => setAdding(true)}
            className="flex items-center gap-2"
          >
            <Plus size={20} /> Add a test
          </Button>
        )}
      </div>

      {error && (
        <p className="mt-6 text-sm font-semibold text-red-500 dark:text-red-400">
          {error}
        </p>
      )}

      {adding && (
        <Card className="mt-6">
          <h2 className="font-heading text-lg font-bold">New test</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Name
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Term 2 Maths test"
                className="mt-1 min-h-[48px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 font-normal focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block text-sm font-semibold">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 font-normal focus:border-brand focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 rounded-2xl bg-surface-muted p-4">
            <label className="block text-sm font-semibold">
              <span className="flex items-center gap-2">
                <ClipboardList size={18} className="text-brand" /> Paste the
                portions (optional)
              </span>
              <textarea
                value={portions}
                onChange={(e) => setPortions(e.target.value)}
                rows={3}
                placeholder={
                  "Copy the portions from the school's message or sheet, e.g.\nCh 2 Fractions, Ch 3 Ratio and proportion, pages 40-55"
                }
                className="mt-1 w-full rounded-2xl border-2 border-line-strong bg-background px-4 py-2 font-normal focus:border-brand focus:outline-none"
              />
            </label>
            <Button
              variant="secondary"
              className="mt-2"
              disabled={!portions.trim()}
              onClick={findChapters}
            >
              Find the chapters
            </Button>
            {portionsNote && (
              <p className="mt-2 text-sm text-muted">{portionsNote}</p>
            )}
          </div>

          <p className="mt-4 text-sm font-semibold">Subject</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {subjects.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSubject(s);
                  setPicked([]);
                }}
                className={clsx(
                  "min-h-[44px] rounded-full px-4 text-sm font-semibold transition",
                  s === subject
                    ? "bg-brand text-white"
                    : "bg-surface ring-1 ring-line hover:bg-line",
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <p className="mt-4 text-sm font-semibold">
            Chapters in the test (portions): tick as many as the test covers
            {picked.length ? ` · ${picked.length} ticked` : ""}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {subjectChapters.map((c) => {
              const on = picked.includes(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() =>
                    setPicked((p) =>
                      on ? p.filter((x) => x !== c.id) : [...p, c.id],
                    )
                  }
                  className={clsx(
                    "flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2 text-left text-sm transition",
                    on
                      ? "border-brand bg-brand-light/10"
                      : "border-line-strong hover:border-brand/50",
                  )}
                  aria-pressed={on}
                >
                  <span>
                    {c.order}. {c.chapter}
                  </span>
                  {c.question_count === 0 && (
                    <span className="shrink-0 text-xs text-muted">
                      no questions yet
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <label className="mt-4 block text-sm font-semibold">
            Notes from the portions sheet (optional)
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. pages 40-55, tables 2 to 9"
              className="mt-1 w-full rounded-2xl border-2 border-line-strong bg-background px-4 py-2 font-normal focus:border-brand focus:outline-none"
            />
          </label>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || !title.trim() || !date || picked.length === 0}
              onClick={save}
            >
              {saving ? "Saving..." : "Save test"}
            </Button>
          </div>
        </Card>
      )}

      {tests === null ? (
        <p className="mt-8 text-muted">Loading your tests...</p>
      ) : chapters.length === 0 ? (
        <Card className="mt-6 text-center">
          <p className="text-muted">
            Your school books need to be set up before you can add a test.
          </p>
          <Link
            href="/help#school-books"
            className="mt-2 inline-block text-sm font-semibold text-brand hover:underline"
          >
            How parents set up the books
          </Link>
        </Card>
      ) : upcoming.length === 0 && !adding ? (
        <Card className="mt-6 text-center">
          <CalendarCheck className="mx-auto text-brand" size={40} />
          <p className="mt-2 text-muted">
            No tests coming up. Add one when you get the portions!
          </p>
        </Card>
      ) : null}

      <div className="mt-6 space-y-4">
        {upcoming.map((t) => (
          <TestCard
            key={t.id}
            test={t}
            byId={byId}
            progress={progress}
            lastMock={lastMock[t.id]}
            attempts={attemptCount[t.id] ?? 0}
            onRemove={() => remove(t)}
            onMock={async (mock) => {
              await setAssessmentMock(t.id, mock);
              await load();
            }}
          />
        ))}
      </div>

      {past.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer font-heading font-semibold text-muted">
            Past tests ({past.length})
          </summary>
          <div className="mt-3 space-y-4 opacity-80">
            {past.map((t) => (
              <TestCard
                key={t.id}
                test={t}
                byId={byId}
                progress={progress}
                lastMock={lastMock[t.id]}
                attempts={attemptCount[t.id] ?? 0}
                onRemove={() => remove(t)}
              />
            ))}
          </div>
        </details>
      )}
    </main>
  );
}

function TestCard({
  test,
  byId,
  progress,
  lastMock,
  attempts,
  onRemove,
  onMock,
}: {
  test: Assessment;
  byId: Record<string, CurriculumChapter>;
  progress: Record<string, ChapterProgress>;
  lastMock?: string;
  attempts: number;
  onRemove: () => void;
  /** Absent for past tests. */
  onMock?: (mock: MockSettings | null) => Promise<void>;
}) {
  const days = daysUntil(test.date);
  const inTest = test.chapter_ids.map((id) => byId[id]).filter(Boolean);
  const practisable = inTest.filter((c) => c.question_count > 0);
  const readiness = practisable.length
    ? Math.round(
        practisable.reduce(
          (sum, c) => sum + readinessOf(progress[c.id] ?? null),
          0,
        ) / practisable.length,
      )
    : 0;
  const waiting = inTest.length - practisable.length;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className={clsx(
              "text-sm font-bold",
              days <= 3 && days >= 0 ? "text-streak" : "text-brand",
            )}
          >
            {whenLabel(days)} ·{" "}
            {new Date(`${test.date}T00:00:00`).toLocaleDateString(undefined, {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </p>
          <h2 className="mt-1 font-heading text-xl font-bold">{test.title}</h2>
          <p className="text-sm text-muted">{test.subject}</p>
        </div>
        <button
          onClick={onRemove}
          title="Remove test"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-line"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {practisable.length > 0 && (
        <div className="mt-4">
          <div className="flex justify-between text-sm">
            <span className="font-semibold">Ready</span>
            <span className="text-muted">{readiness}%</span>
          </div>
          <div className="mt-1">
            <ProgressBar
              value={readiness}
              colorClassName={readiness >= 80 ? "bg-xp" : "bg-brand"}
            />
          </div>
        </div>
      )}

      <ul className="mt-4 space-y-2">
        {inTest.map((c) => {
          const p = progress[c.id] ?? null;
          return (
            <li
              key={c.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              {c.question_count > 0 ? (
                <Link
                  href={`/dashboard/practice?chapter=${encodeURIComponent(c.id)}`}
                  className="hover:text-brand hover:underline"
                >
                  {c.order}. {c.chapter}
                </Link>
              ) : (
                <span className="text-muted">
                  {c.order}. {c.chapter}
                </span>
              )}
              <span className="shrink-0 text-xs font-semibold text-muted">
                {c.question_count > 0
                  ? MASTERY_LABELS[masteryOf(p)]
                  : "Questions coming soon"}
              </span>
            </li>
          );
        })}
      </ul>
      {test.notes && (
        <p className="mt-3 rounded-2xl bg-surface-muted p-3 text-sm text-muted">
          {test.notes}
        </p>
      )}
      {waiting > 0 && (
        <p className="mt-3 text-xs text-muted">
          {waiting} chapter{waiting > 1 ? "s" : ""} still need
          {waiting > 1 ? "" : "s"} practice questions. A parent can ask for them
          (Help › updating the school books).
        </p>
      )}

      {practisable.length > 0 && (
        <Link
          href={`/dashboard/practice?assessment=${encodeURIComponent(test.id)}`}
          className="mt-4 flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-95"
        >
          <Target size={20} /> Practise for this test
        </Link>
      )}

      {practisable.length > 0 && (
        <MockSection
          test={test}
          available={practisable.reduce((sum, c) => sum + c.question_count, 0)}
          lastMock={lastMock}
          onMock={onMock}
        />
      )}

      {attempts > 0 && (
        <Link
          href={`/dashboard/history?assessment=${encodeURIComponent(test.id)}`}
          className="mt-2 flex min-h-[44px] items-center justify-center gap-2 text-sm font-semibold text-muted transition hover:text-brand"
        >
          <History size={16} /> {attempts} attempt{attempts > 1 ? "s" : ""}:
          review them
        </Link>
      )}
    </Card>
  );
}

/**
 * Timed mock test: off unless the student or a parent asks for one. Practice
 * stays the main button; this is a quiet link until a mock is set up.
 */
function MockSection({
  test,
  available,
  lastMock,
  onMock,
}: {
  test: Assessment;
  available: number;
  lastMock?: string;
  onMock?: (mock: MockSettings | null) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const choices = MOCK_QUESTION_CHOICES.filter((n) => n <= available);
  const [questions, setQuestions] = useState(
    test.mock?.questions ?? choices.at(-1) ?? Math.min(10, available),
  );
  const [minutes, setMinutes] = useState(
    test.mock?.minutes ?? suggestedMinutes(questions),
  );
  const [busy, setBusy] = useState(false);

  const save = async (mock: MockSettings | null) => {
    if (!onMock) return;
    setBusy(true);
    try {
      await onMock(mock);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  if (editing && onMock) {
    const pill = (on: boolean) =>
      clsx(
        "min-h-[44px] rounded-full px-4 text-sm font-semibold transition",
        on
          ? "bg-brand text-white"
          : "bg-surface ring-1 ring-line hover:bg-line",
      );
    return (
      <div className="mt-4 rounded-2xl bg-surface-muted p-4">
        <p className="font-heading font-bold">Timed mock test</p>
        <p className="text-sm text-muted">
          For final practice: a timer, no hints, and the answers at the end.
        </p>
        <p className="mt-3 text-sm font-semibold">Questions</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {(choices.length ? choices : [available]).map((n) => (
            <button
              key={n}
              aria-label={`${n} questions`}
              aria-pressed={n === questions}
              className={pill(n === questions)}
              onClick={() => {
                setQuestions(n);
                setMinutes(suggestedMinutes(n));
              }}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm font-semibold">Time limit (minutes)</p>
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
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {test.mock && (
            <Button variant="ghost" disabled={busy} onClick={() => save(null)}>
              Remove mock
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => setEditing(false)}
          >
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => save({ questions, minutes })}>
            {busy ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    );
  }

  if (!test.mock) {
    return onMock ? (
      <button
        onClick={() => setEditing(true)}
        className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm font-semibold text-muted transition hover:text-brand"
      >
        <Timer size={16} /> Want a timed mock test? Add one
      </button>
    ) : null;
  }

  return (
    <div className="mt-3">
      <Link
        href={`/dashboard/mock?assessment=${encodeURIComponent(test.id)}`}
        className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-surface px-6 font-semibold text-brand transition hover:bg-brand-light/10"
      >
        <Timer size={20} /> Timed mock test · {test.mock.questions} questions,{" "}
        {test.mock.minutes} min
      </Link>
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>{lastMock ? `Last mock: ${lastMock}` : "Not tried yet"}</span>
        {onMock && (
          <button
            onClick={() => setEditing(true)}
            className="min-h-[44px] px-2 font-semibold hover:text-brand"
          >
            Change
          </button>
        )}
      </div>
    </div>
  );
}
