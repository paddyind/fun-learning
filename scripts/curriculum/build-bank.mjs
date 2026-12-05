#!/usr/bin/env node
/**
 * Build a leveled question bank for each chapter of a grade's content pack.
 *
 * Runs on a parent's machine, never in the app or CI. It reads the content
 * pack from CURRICULUM_DIR (outside this repo) and writes the banks back into
 * the same folder, so no book text or generated questions ever enter git.
 * The contract is documented in docs/curriculum-sources.md.
 *
 *   node --env-file=.env.local scripts/curriculum/build-bank.mjs --grade "Grade 3" --dry-run
 *   node --env-file=.env.local scripts/curriculum/build-bank.mjs --grade "Grade 3" \
 *        --subjects Mathematics --chapters "Addition and Subtraction,Fractions"
 *
 * Input:  $CURRICULUM_DIR/<grade>/index.json and <grade>/_rag/pages/<Subject> - <NN - Title>.md
 * Output: $CURRICULUM_DIR/<grade>/_bank/<Subject>/<NN - Title>.json
 *
 * A chapter is skipped when its bank already exists and was built from the
 * same page text (sha256), unless --force is given.
 *
 * --check validates existing banks (however they were written, e.g. by Claude
 * in Claude Code) with the same rules, and reports stale ones. No AI calls.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { GoogleGenAI, Type } from "@google/genai";
import { BANK_VERSION, chaptersFor, checkBank, checkQuestions, fail, gradeDirFor, list } from "./bank-lib.mjs";

const LEVELS = { 1: "Warm-up", 2: "Core", 3: "Challenge" };
const PER_LEVEL = 10;

const { values: args } = parseArgs({
  options: {
    grade: { type: "string" },
    subjects: { type: "string" },
    chapters: { type: "string" },
    force: { type: "boolean", default: false },
    check: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    "no-verify": { type: "boolean", default: false },
  },
});

const gradeDir = gradeDirFor(args.grade);
const chapters = chaptersFor(gradeDir, { subjects: list(args.subjects), chapters: list(args.chapters) });
if (chapters.length === 0) fail("no chapters matched --subjects/--chapters");

const sha = (s) => createHash("sha256").update(s).digest("hex");

if (args.check) {
  let bad = 0;
  let checked = 0;
  for (const ch of chapters) {
    if (!existsSync(ch.bankFile)) continue;
    checked++;
    const bank = JSON.parse(readFileSync(ch.bankFile, "utf8"));
    const problems = checkBank(bank);
    if (existsSync(ch.pagesFile) && bank.source_hash !== sha(readFileSync(ch.pagesFile, "utf8"))) {
      problems.push("stale: the chapter text changed since this bank was written");
    }
    const counts = [1, 2, 3].map((l) => (bank.questions ?? []).filter((q) => q.level === l).length);
    if (problems.length === 0) {
      console.log(`✓ ${ch.subject} / ${ch.stem}: ${bank.questions.length} questions (${counts.join("/")})`);
    } else {
      bad++;
      console.log(`✗ ${ch.subject} / ${ch.stem}:`);
      for (const p of problems) console.log(`    - ${p}`);
    }
  }
  console.log(`\nChecked ${checked} bank(s), ${bad} with problems.`);
  process.exit(bad ? 1 : 0);
}

// ---------- Gemini ----------

let client;
function gemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.startsWith("your")) fail("GEMINI_API_KEY is not set in .env.local");
  client ??= new GoogleGenAI({ apiKey: key });
  return client;
}
const MODEL = process.env.GEMINI_BANK_MODEL || process.env.GEMINI_MODEL || "gemini-2.5-flash";

const QUESTION = {
  type: Type.OBJECT,
  properties: {
    skill_id: { type: Type.STRING },
    level: { type: Type.INTEGER },
    type: { type: Type.STRING, enum: ["mcq", "short_answer"] },
    question: { type: Type.STRING },
    options: { type: Type.ARRAY, items: { type: Type.STRING } },
    correctAnswer: { type: Type.STRING },
    acceptableKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    explanation: { type: Type.STRING },
    pages: { type: Type.ARRAY, items: { type: Type.INTEGER } },
  },
  required: ["skill_id", "level", "type", "question", "options", "correctAnswer", "acceptableKeywords", "explanation", "pages"],
};

const BANK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    skills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          pages: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        },
        required: ["id", "name", "pages"],
      },
    },
    questions: { type: Type.ARRAY, items: QUESTION },
  },
  required: ["summary", "skills", "questions"],
};

function bankPrompt(ch, text) {
  return `You are writing practice questions for a ${ch.grade} student, using ONLY this chapter of their school book.
Subject: ${ch.subject}. Chapter: ${ch.chapter}.
The chapter text is below, split by "## Page N" headings (N is the page number within this chapter).

Steps:
1. "summary": 2-3 sentences on what the chapter teaches, for a parent.
2. "skills": the 4-8 skills the chapter actually teaches, in book order. id "s1", "s2"...; "pages" = where each is taught.
3. "questions": exactly ${PER_LEVEL} questions at each of three levels (${PER_LEVEL * 3} total), spread across the skills:
   - level 1 (${LEVELS[1]}): one step, the easiest examples the book itself uses.
   - level 2 (${LEVELS[2]}): the standard of the book's own exercises — numbers, vocabulary and steps at the same size as the book.
   - level 3 (${LEVELS[3]}): what a strong student meets in a school test: word problems, two steps, reasoning, "explain why", spot the mistake.
   Never write easier than the book. Use the book's own number sizes, names, settings and terms.
Rules for each question:
- "type": "mcq" (exactly 4 distinct options, correctAnswer copied exactly from options) or "short_answer" (options [], 2-4 acceptableKeywords). Use mostly mcq; at most a third short_answer, only at levels 2-3.
- Wrong options must be believable mistakes (e.g. forgot to regroup), not silly ones.
- "explanation": 1-3 short, encouraging sentences showing how to get the answer, for an 8-to-11-year-old.
- "pages": the chapter page(s) the student should re-read.
- Every question must be answerable without seeing a picture. Do not refer to "the picture" or "the table above".
- For maths, double-check every calculation.

Chapter text:
${text}`;
}

const VERIFY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { n: { type: Type.INTEGER }, answer: { type: Type.STRING }, ok: { type: Type.BOOLEAN } },
        required: ["n", "answer", "ok"],
      },
    },
  },
  required: ["answers"],
};

/** Independent second pass: solve each question blind and flag disagreements or ambiguity. */
async function verify(ch, questions) {
  const numbered = questions
    .map((q, n) => `${n}. ${q.question}${q.options.length ? `\n   Options: ${q.options.join(" | ")}` : ""}\n   Proposed answer: ${q.correctAnswer}`)
    .join("\n");
  const res = await gemini().models.generateContent({
    model: MODEL,
    contents: `Check these ${ch.subject} questions for a ${ch.grade} student. For each, solve it yourself first, then set "ok": true only if the proposed answer is correct, it is the only correct option, and the question is clear without a picture. "answer" = your own answer.\n\n${numbered}`,
    config: { responseMimeType: "application/json", responseSchema: VERIFY_SCHEMA, temperature: 0 },
  });
  const verdicts = new Map(JSON.parse(res.text).answers.map((a) => [a.n, a.ok]));
  return questions.filter((_, n) => verdicts.get(n) === true);
}

// ---------- main ----------

let built = 0;
let skipped = 0;

for (const ch of chapters) {
  const label = `${ch.subject} / ${ch.stem}`;
  if (!existsSync(ch.pagesFile)) {
    console.log(`- ${label}: no extracted text (${basename(ch.pagesFile)}), run the source's rag step`);
    continue;
  }
  const text = readFileSync(ch.pagesFile, "utf8");
  const hash = sha(text);
  const pages = (text.match(/^## Page \d+/gm) ?? []).length;

  if (!args.force && existsSync(ch.bankFile)) {
    const old = JSON.parse(readFileSync(ch.bankFile, "utf8"));
    if (old.source_hash === hash && old.version === BANK_VERSION) {
      skipped++;
      console.log(`= ${label}: up to date (${old.questions.length} questions)`);
      continue;
    }
  }

  if (args["dry-run"]) {
    console.log(`? ${label}: would build (${pages} pages, ~${Math.round(text.length / 4)} tokens)`);
    continue;
  }

  process.stdout.write(`+ ${label}: generating… `);
  const res = await gemini().models.generateContent({
    model: MODEL,
    contents: bankPrompt(ch, text),
    config: { responseMimeType: "application/json", responseSchema: BANK_SCHEMA, temperature: 0.7 },
  });
  const draft = JSON.parse(res.text);
  const structural = checkQuestions(draft.questions ?? [], draft.skills ?? []).kept;
  const questions = args["no-verify"] ? structural : await verify(ch, structural);

  const counts = [1, 2, 3].map((l) => questions.filter((q) => q.level === l).length);
  const bank = {
    version: BANK_VERSION,
    grade: ch.grade,
    subject: ch.subject,
    chapter: ch.chapter,
    title: ch.title,
    content_id: ch.contentId,
    source_hash: hash,
    model: MODEL,
    generated_at: new Date().toISOString(),
    reviewed: false,
    summary: draft.summary ?? "",
    skills: draft.skills ?? [],
    questions: questions.map((q, i) => ({ id: `${ch.contentId}-${i + 1}`, ...q })),
  };
  mkdirSync(dirname(ch.bankFile), { recursive: true });
  writeFileSync(ch.bankFile, JSON.stringify(bank, null, 2));
  built++;
  console.log(
    `${questions.length}/${draft.questions?.length ?? 0} kept (warm-up ${counts[0]}, core ${counts[1]}, challenge ${counts[2]})`,
  );
}

console.log(`\nDone: ${built} built, ${skipped} up to date. Banks: ${join(gradeDir, "_bank")}`);
