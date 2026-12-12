import "server-only";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join, resolve } from "node:path";
import { gradesToImport, latestGradeFolders, machineName, stamp, versionLabel } from "@/scripts/content/pack.mjs";
import { readLog, readState } from "@/scripts/content/log.mjs";
import type { Grade } from "@/lib/db";

/**
 * Books on the server (ROADMAP P8a). The app reads one plain folder on its own
 * computer (CURRICULUM_DIR, mounted at /content in the container). New
 * questions arrive as dated grade folders the parent moves there by hand
 * (through the family's Google Drive, a USB stick, anything); the parent page
 * shows what's there and imports what's new. No cloud account or setup.
 */

const expandHome = (p: string) => (p.startsWith("~") ? join(homedir(), p.slice(1)) : p);
const KIDS_PAGES = "Kids pages";

/** This computer's books folder, or null when there isn't one. */
export function booksRoot(): string | null {
  const dir = resolve(expandHome(process.env.CURRICULUM_DIR || "~/Documents/Lighthouse Curriculum"));
  return existsSync(dir) ? dir : null;
}

export const thisMachine = () => machineName(process.env.CONTENT_MACHINE || hostname());

const readJson = <T>(file: string): T | null => {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
};

export interface BooksGrade {
  grade: string;
  folder: string;
  version: string | null;
  version_label: string;
  imported_folder: string | null;
  is_new: boolean;
  subjects: { subject: string; chapters: number; banks: number }[];
}

/** Everything the parent's Books page shows. Paths and counts only, never book text. */
export function readBooks() {
  const root = booksRoot();
  const machine = thisMachine();
  if (!root) return { folder: null, machine, grades: [] as BooksGrade[], kid_pages: 0, log: [], running: null, last_import: null };
  const state = readState(root, machine) as {
    imported?: Record<string, string>;
    running?: { action: string; since: string } | null;
    last_import?: { at: string; ok: boolean; grades: { grade: string; folder: string; ok: boolean }[] };
  };
  const latest = latestGradeFolders(readdirSync(root).filter((d) => existsSync(join(root, d, "index.json"))));
  const fresh = new Set(gradesToImport(latest, state.imported ?? {}));
  const grades: BooksGrade[] = latest.map((g: { grade: string; folder: string; version: string | null }) => {
    const index = readJson<{ subject: string; file: string }[]>(join(root, g.folder, "index.json")) ?? [];
    const bySubject = new Map<string, { chapters: number; banks: number }>();
    for (const b of index) {
      const stem = b.file.split("/").pop()!.replace(/\.pdf$/i, "");
      const s = bySubject.get(b.subject) ?? { chapters: 0, banks: 0 };
      s.chapters += 1;
      if (existsSync(join(root, g.folder, "_bank", b.subject, `${stem}.json`))) s.banks += 1;
      bySubject.set(b.subject, s);
    }
    return {
      grade: g.grade,
      folder: g.folder,
      version: g.version,
      version_label: versionLabel(g.version),
      imported_folder: state.imported?.[g.grade] ?? null,
      is_new: fresh.has(g.grade),
      subjects: Array.from(bySubject.entries())
        .map(([subject, s]) => ({ subject, ...s }))
        .sort((a, b) => b.banks - a.banks || a.subject.localeCompare(b.subject)),
    };
  });
  const kidsDir = join(root, KIDS_PAGES);
  const kid_pages = existsSync(kidsDir)
    ? readdirSync(kidsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .reduce((n, d) => n + readdirSync(join(kidsDir, d.name)).filter((f) => f.endsWith(".md")).length, 0)
    : 0;
  const running = state.running && Date.now() - Date.parse(state.running.since) < 30 * 60 * 1000 ? state.running : null;
  return {
    folder: process.env.CONTENT_HOST_DIR || root, // the path as the parent sees it, not the container's /content
    machine,
    grades,
    kid_pages,
    log: readLog(root, 20),
    running,
    last_import: state.last_import ?? null,
  };
}

/** Import what's new (or every grade) in the background; the page polls readBooks(). */
export function startImport(opts: { familyCode?: string; all?: boolean }) {
  const root = booksRoot();
  if (!root) throw new Error("No books folder on this computer.");
  const script = join(process.cwd(), "scripts", "content", "import-new.mjs");
  const args = [script, "--json", ...(opts.familyCode ? ["--family-code", opts.familyCode] : []), ...(opts.all ? ["--all"] : [])];
  spawn(process.execPath, args, {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, CURRICULUM_DIR: root, CONTENT_MACHINE: thisMachine() },
  }).unref();
}

const safeName = (s: string, max = 60) =>
  s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, "").slice(0, max) || "untitled"; // no "..", no hidden files

const IMAGE_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

/**
 * Keep a page a kid added (ROADMAP P8a): the photo and its extracted text go to
 * "Kids pages/<kid>/<YYYY-MM-DD HHMMSS> - <subject> - <title>.md" (+ image) in
 * this computer's books folder, so a parent can bring them to the Mac to make
 * questions from. Local disk only, never Cloud Storage. Best effort: a page
 * that can't be saved never fails the upload.
 */
export function saveKidPage(input: {
  grade: Grade;
  kidName: string;
  subjectName: string;
  title: string;
  volumeTag: string;
  extractedText: string;
  image: Buffer;
  mimeType: string;
  studyMaterialId: string;
}): string | null {
  const root = booksRoot();
  if (!root || process.env.CONTENT_SAVE_UPLOADS === "false") return null;
  // Only into a real books folder, never an empty placeholder mount.
  if (!latestGradeFolders(readdirSync(root)).length) return null;
  try {
    const dir = join(root, KIDS_PAGES, safeName(input.kidName, 40));
    mkdirSync(dir, { recursive: true });
    const base = `${stamp()} - ${safeName(input.subjectName, 30)} - ${safeName(input.title)}`;
    const ext = IMAGE_EXT[input.mimeType] ?? "img";
    writeFileSync(join(dir, `${base}.${ext}`), input.image);
    const front = [
      "---",
      `title: ${JSON.stringify(input.title)}`,
      `subject: ${JSON.stringify(input.subjectName)}`,
      `grade: ${JSON.stringify(input.grade)}`,
      `volume: ${JSON.stringify(input.volumeTag)}`,
      `kid: ${JSON.stringify(input.kidName)}`,
      `added_at: ${new Date().toISOString()}`,
      `added_on: ${thisMachine()}`,
      `study_material_id: ${input.studyMaterialId}`,
      `photo: ${JSON.stringify(`${base}.${ext}`)}`,
      "---",
      "",
    ].join("\n");
    writeFileSync(join(dir, `${base}.md`), front + input.extractedText + "\n");
    return join(dir, `${base}.md`);
  } catch (err) {
    console.error("Couldn't keep the uploaded page in the books folder:", err);
    return null;
  }
}
