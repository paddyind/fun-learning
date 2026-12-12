"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, FolderOpen, Library, Loader2, Sparkles } from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

// Books (ROADMAP P8a), for parents: what's in this computer's books folder,
// which grades have new questions, and the Import button. New questions come
// as dated folders the parent moves here by hand (e.g. through Google Drive in
// the browser); no account or setup. The work runs on the server (/api/content).

interface BooksGrade {
  grade: string;
  folder: string;
  version: string | null;
  version_label: string;
  imported_folder: string | null;
  is_new: boolean;
  subjects: { subject: string; chapters: number; banks: number }[];
}
interface LogEntry {
  at: string;
  machine: string;
  action: string;
  ok?: boolean;
  grade?: string;
  folder?: string;
  banks?: number;
  grades?: { grade: string; folder: string; ok: boolean }[];
}
interface Books {
  folder: string | null;
  machine: string;
  grades: BooksGrade[];
  kid_pages: number;
  log: LogEntry[];
  running: { action: string; since: string } | null;
  last_import: { at: string; ok: boolean } | null;
}

function when(iso?: string) {
  if (!iso) return "never";
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function GradeCard({ g }: { g: BooksGrade }) {
  const total = g.subjects.reduce((n, s) => n + s.chapters, 0);
  const withQ = g.subjects.reduce((n, s) => n + s.banks, 0);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-lg font-bold">{g.grade}</h3>
          <p className="text-sm text-muted">{g.version_label ? `Questions from ${g.version_label}` : "Full book download on this computer"}</p>
        </div>
        {g.is_new ? (
          <span className="flex items-center gap-1 rounded-full bg-encourage/10 px-3 py-1 text-sm font-semibold text-encourage">
            <Sparkles size={16} /> New, not imported yet
          </span>
        ) : !g.version ? (
          <span className="rounded-full bg-line px-3 py-1 text-sm font-semibold text-muted">Working copy (questions written here)</span>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-xp/10 px-3 py-1 text-sm font-semibold text-xp">
            <CheckCircle2 size={16} /> In the app
          </span>
        )}
      </div>
      <p className="mt-2 text-sm">{withQ} of {total} chapters have questions</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-brand">Subjects</summary>
        <ul className="mt-2 space-y-1 text-sm">
          {g.subjects.map((s) => (
            <li key={s.subject} className="flex justify-between gap-3">
              <span>{s.subject}</span>
              <span className={s.banks ? "" : "text-muted"}>{s.banks}/{s.chapters}</span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

export default function FamilyBooksPage() {
  const { appUser, loading } = useActiveProfile();
  const [books, setBooks] = useState<Books | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/content", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't load Books");
      setBooks(body);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load Books");
    }
  }, []);

  useEffect(() => {
    if (appUser?.role === "guardian") load();
  }, [appUser?.role, load]);

  const running = Boolean(books?.running);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [running, load]);

  const importNow = async (all: boolean) => {
    if (all && !window.confirm("Import every grade again? The kids' progress is kept.")) return;
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "import", all }) });
      if (!res.ok) throw new Error((await res.json()).error ?? "That didn't start");
      await new Promise((r) => setTimeout(r, 800));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't start");
    } finally {
      setStarting(false);
    }
  };

  const newCount = books?.grades.filter((g) => g.is_new).length ?? 0;

  return (
    <main className="mx-auto max-w-4xl">
      <div className="flex items-center gap-2">
        <Library className="text-brand" size={28} />
        <h1 className="font-heading text-2xl font-bold text-foreground">Books</h1>
      </div>
      <p className="mt-1 text-muted">The school books&apos; questions the kids practise, from a folder on this computer.</p>

      {loading || !appUser ? (
        <Loader2 className="mt-6 animate-spin text-muted" size={24} />
      ) : appUser.role !== "guardian" ? (
        <Card className="mt-6">Only a parent can open this page. <Link href="/dashboard" className="text-brand underline">Back</Link></Card>
      ) : !books ? (
        error ? <p className="mt-6 text-red-500">{error}</p> : <Loader2 className="mt-6 animate-spin text-muted" size={24} />
      ) : (
        <>
          {error && <p className="mt-4 font-semibold text-red-500">{error}</p>}

          <Card className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold">{newCount ? `New questions for ${newCount} grade${newCount > 1 ? "s" : ""}` : "Everything is in the app"}</h2>
                <p className="text-sm text-muted">
                  {running ? "Importing…" : `Last import: ${when(books.last_import?.at)}${books.last_import && !books.last_import.ok ? " (with problems)" : ""}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button className="flex items-center gap-2" disabled={!newCount || running || starting} onClick={() => importNow(false)}>
                  {running ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />} Import
                </Button>
                <Button variant="ghost" disabled={running || starting || !books.grades.length} onClick={() => importNow(true)}>
                  Import all again
                </Button>
              </div>
            </div>
          </Card>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {books.grades.map((g) => (
              <GradeCard key={g.grade} g={g} />
            ))}
          </div>
          {!books.grades.length && (
            <Card className="mt-6 text-muted">No grade folders here yet. See &quot;Getting new questions&quot; below.</Card>
          )}

          <Card className="mt-6">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold"><FolderOpen size={20} className="text-brand" /> Getting new questions</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
              <li>
                New questions come as a folder named like <span className="font-mono">Grade 3 – 2026-12-12 093000</span>, made on the
                computer where questions are written. Keep it in your Google Drive: drive.google.com → New → Folder upload.
              </li>
              <li>
                On this computer, download that folder from Google Drive and put it in the books folder:{" "}
                <span className="break-all font-mono">{books.folder ?? "not set up yet"}</span>
              </li>
              <li>Open this page and click <strong>Import</strong>. The newest folder of each grade is used.</li>
            </ol>
            <p className="mt-3 text-xs text-muted">
              The kids do nothing; they see the new chapters on any device. The books and questions are for your own children&apos;s
              study only; keep the Drive folder private.
            </p>
          </Card>

          <Card className="mt-6">
            <h2 className="font-heading text-lg font-bold">Pages the kids added</h2>
            <p className="mt-1 text-sm text-muted">
              {books.kid_pages
                ? `${books.kid_pages} page(s), in the books folder under "Kids pages", each named with the date and time. Upload that folder to Google Drive to make questions from them.`
                : "None yet. When a kid adds a page, its photo and text are kept here with the date and time in the name."}
            </p>
          </Card>

          {books.log.length > 0 && (
            <Card className="mt-6">
              <h2 className="font-heading text-lg font-bold">History</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {books.log.map((e) => (
                  <li key={`${e.at}-${e.machine}-${e.action}-${e.grade ?? ""}`} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      <span className={e.ok === false ? "text-red-500" : "text-xp"}>{e.ok === false ? "✗" : "✓"}</span>{" "}
                      <span className="font-semibold">{e.action === "export" ? "Questions folder made" : "Imported"}</span>{" "}
                      {e.action === "export" ? `${e.grade}, ${e.banks} chapters` : e.grades?.map((g) => g.grade).join(", ")} on {e.machine}
                    </span>
                    <span className="text-muted">{when(e.at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </main>
  );
}
