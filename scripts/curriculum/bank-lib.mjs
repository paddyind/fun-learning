/**
 * Shared by the curriculum scripts: locating a grade's content pack and
 * checking question banks. Pure Node, no AI. See docs/curriculum-sources.md.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

export const BANK_VERSION = 1;
// Subjects whose books have text. Art, SEL and AI Literacy books have none to build questions from.
export const DEFAULT_SUBJECTS = [
  // Grade 3 (CBSE-style primary)
  "Mathematics", "English", "Science", "Global Perspectives", "Hindi", "Technology",
  // Grade 6 (Cambridge lower secondary); only subjects present in a grade's index are used
  "Physics", "Chemistry", "Biology", "History", "Geography", "Computing", "French",
];

export function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

export const list = (s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : null);
const expandHome = (p) => (p.startsWith("~") ? join(homedir(), p.slice(1)) : p);

/** The content pack's top folder (CURRICULUM_DIR), refusing anything inside this git repo. */
export function contentRoot() {
  const root = resolve(expandHome(process.env.CURRICULUM_DIR || "~/Documents/Lighthouse Curriculum"));
  if (!existsSync(root)) fail(`CURRICULUM_DIR ${root} doesn't exist`);
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  if ((realpathSync(root) + sep).startsWith(realpathSync(repoRoot) + sep)) {
    fail("CURRICULUM_DIR is inside the fun-learning repo. Keep book data outside git.");
  }
  return root;
}

/** The grade's content-pack folder. */
export function gradeDirFor(grade) {
  if (!grade) fail('--grade is required, e.g. --grade "Grade 3"');
  const gradeDir = resolve(contentRoot(), grade);
  if (!existsSync(join(gradeDir, "index.json"))) fail(`no index.json in ${gradeDir}`);
  return gradeDir;
}

/** index.json entries for the chosen subjects/chapters, with their text and bank paths. */
export function chaptersFor(gradeDir, { subjects, chapters } = {}) {
  const wantSubjects = subjects ?? DEFAULT_SUBJECTS;
  const wantChapters = chapters?.map((c) => c.toLowerCase());
  const index = JSON.parse(readFileSync(join(gradeDir, "index.json"), "utf8"));
  return index
    .filter((b) => wantSubjects.includes(b.subject))
    .filter(
      (b) => !wantChapters || wantChapters.includes(b.title.toLowerCase()) || wantChapters.includes(b.chapter.toLowerCase()),
    )
    .map((b) => {
      const stem = basename(b.file, ".pdf"); // "02 - Addition and Subtraction"
      return {
        ...b,
        stem,
        order: Number.parseInt(stem, 10) || 0,
        pagesFile: join(gradeDir, "_rag", "pages", `${b.subject} - ${stem}.md`),
        bankFile: join(gradeDir, "_bank", b.subject, `${stem}.json`),
      };
    });
}

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
const PICTURE = /\b(picture|image|diagram|figure|table above|shown above)\b/i;

/**
 * Keep only well-formed questions; returns { kept, dropped: [{question, reason}] }.
 * Used on fresh AI output and, in --check mode, on banks written by hand or by Claude.
 */
export function checkQuestions(raw, skills) {
  const skillIds = new Set(skills.map((s) => s.id));
  const seen = new Set();
  const kept = [];
  const dropped = [];
  for (const q of raw) {
    const reject = (reason) => dropped.push({ question: String(q.question ?? "").slice(0, 80), reason });
    const options = (q.options ?? []).map((o) => String(o).trim());
    const level = Number(q.level);
    if (![1, 2, 3].includes(level)) { reject("level must be 1, 2 or 3"); continue; }
    if (!q.question?.trim() || !q.correctAnswer?.trim()) { reject("missing question or answer"); continue; }
    if (q.type === "mcq") {
      if (options.length !== 4 || new Set(options.map(norm)).size !== 4) { reject("mcq needs 4 different options"); continue; }
      if (!options.some((o) => norm(o) === norm(q.correctAnswer))) { reject("answer is not one of the options"); continue; }
    } else if (q.type === "short_answer") {
      if (!q.acceptableKeywords?.length) { reject("short answer needs keywords"); continue; }
    } else { reject(`unknown type ${q.type}`); continue; }
    if (PICTURE.test(q.question)) { reject("depends on a picture"); continue; }
    if (!skillIds.has(q.skill_id)) { reject(`unknown skill ${q.skill_id}`); continue; }
    const key = norm(q.question);
    if (seen.has(key)) { reject("duplicate"); continue; }
    seen.add(key);
    kept.push({
      ...(q.id ? { id: q.id } : {}),
      skill_id: q.skill_id,
      level,
      type: q.type,
      question: q.question.trim(),
      options: q.type === "mcq" ? options : [],
      correctAnswer: q.type === "mcq" ? options.find((o) => norm(o) === norm(q.correctAnswer)) : q.correctAnswer.trim(),
      acceptableKeywords: q.acceptableKeywords ?? [],
      explanation: q.explanation?.trim() ?? "",
      pages: (q.pages ?? []).filter((p) => Number.isInteger(p) && p > 0),
    });
  }
  return { kept, dropped };
}

/** Validate a whole bank file; returns a list of problems (empty = good). */
export function checkBank(bank) {
  const problems = [];
  if (bank.version !== BANK_VERSION) problems.push(`version ${bank.version} (expected ${BANK_VERSION})`);
  for (const k of ["grade", "subject", "chapter", "content_id", "source_hash", "summary"]) {
    if (bank[k] === undefined || bank[k] === "") problems.push(`missing ${k}`);
  }
  if (!Array.isArray(bank.skills) || bank.skills.length === 0) problems.push("no skills");
  const { kept, dropped } = checkQuestions(bank.questions ?? [], bank.skills ?? []);
  for (const d of dropped) problems.push(`question "${d.question}…": ${d.reason}`);
  const ids = new Set();
  for (const q of bank.questions ?? []) {
    if (!q.id) problems.push(`question "${String(q.question).slice(0, 40)}…" has no id`);
    else if (ids.has(q.id)) problems.push(`duplicate id ${q.id}`);
    ids.add(q.id);
  }
  for (const level of [1, 2, 3]) {
    if (!kept.some((q) => q.level === level)) problems.push(`no level ${level} questions`);
  }
  return problems;
}
