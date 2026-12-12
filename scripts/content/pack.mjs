/**
 * Books (ROADMAP P8a): pure helpers for the books folder, no I/O, so
 * tests/content-pack.test.mjs runs them directly.
 *
 * The app reads one plain folder on its own computer (CURRICULUM_DIR). A grade
 * is either the full download on the Mac ("Grade 3", with the PDFs), or a dated
 * copy made for the app ("Grade 3 – 2026-12-12 0930": the chapter list and
 * question banks only, ~1 MB), moved by hand through the family's Google Drive.
 * The newest dated copy of a grade wins.
 */

const GRADE_FOLDER = /^(Grade \d+)(?: – (\d{4}-\d{2}-\d{2} \d{6}))?$/;

/** "Grade 3 – 2026-12-12 093000" → { grade: "Grade 3", version: "2026-12-12 093000" }; null if not a grade folder. */
export function parseGradeFolder(name) {
  const m = GRADE_FOLDER.exec(String(name).normalize("NFC"));
  return m ? { grade: m[1], version: m[2] ?? null } : null;
}

/** The folder to use per grade: the newest dated copy, else the plain grade folder. Sorted by grade number. */
export function latestGradeFolders(names) {
  const best = new Map();
  for (const name of names) {
    const p = parseGradeFolder(name);
    if (!p) continue;
    const cur = best.get(p.grade);
    if (!cur || (p.version && (!cur.version || p.version > cur.version))) best.set(p.grade, { ...p, folder: name });
  }
  return [...best.values()].sort((a, b) => Number(a.grade.slice(6)) - Number(b.grade.slice(6)));
}

/** The dated folder name for a fresh copy. */
export const datedFolder = (grade, at = new Date()) => `${grade} – ${stamp(at)}`;

/** A short, file-name-safe machine name ("Padmas-MacBook-Pro.local" → "padmas-macbook-pro"). */
export function machineName(raw) {
  const name = String(raw || "")
    .split(".")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return name || "machine";
}

/** Local time as "2026-12-12 093000", for names that sort by time. */
export function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

/** "2026-12-12 093000" → "12 Dec 2026, 09:30" for people. */
export function versionLabel(version) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})(\d{2})/.exec(version ?? "");
  if (!m) return "";
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m[2]) - 1];
  return `${Number(m[3])} ${month} ${m[1]}, ${m[4]}:${m[5]}`;
}

/**
 * Which grades have a dated questions folder newer than what this computer
 * imported. latest: latestGradeFolders(); imported: { "Grade 3": "<folder>" }.
 * A plain "Grade 3" folder is the Mac's working copy, imported as questions
 * are written (bank:import), so it never counts as new; "Import all again" still takes it.
 */
export function gradesToImport(latest, imported) {
  return latest.filter((g) => g.version && imported[g.grade] !== g.folder).map((g) => g.grade);
}
