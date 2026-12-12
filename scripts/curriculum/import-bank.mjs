#!/usr/bin/env node
/**
 * Import a grade's question banks into Firestore for one family.
 *
 *   npm run bank:import -- --grade "Grade 3"                       # local emulator, the only family
 *   npm run bank:import -- --grade "Grade 3" --family-code ABC-234 # pick the family by its code
 *   npm run bank:import -- --grade "Grade 3" --real                # home host: real Firestore
 *
 * Every chapter in the grade's index.json becomes
 * curriculum_chapters/{family}__{content_id}, so the whole syllabus can be
 * picked for an assessment. Chapters with a bank also get
 * curriculum_banks/{same id} (the questions); chapters without one show as
 * "questions coming soon". Re-running replaces both. Banks with problems
 * (see `npm run bank:check`) are not imported.
 *
 * Talks to the emulator when NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true (dev
 * machines). Real Firestore needs --real and the FIREBASE_ADMIN_* service
 * account, so a dev machine can't write to the family's data by accident.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { FieldValue } from "firebase-admin/firestore";
import { connect, resolveFamily } from "./firestore.mjs";
import { chaptersFor, checkBank, fail, gradeDirFor, list } from "./bank-lib.mjs";

const { values: args } = parseArgs({
  options: {
    grade: { type: "string" },
    folder: { type: "string" }, // a dated copy, e.g. "Grade 3 – 2026-12-12 0930" (Books, ROADMAP P8a)
    subjects: { type: "string" },
    chapters: { type: "string" },
    "family-code": { type: "string" },
    real: { type: "boolean", default: false },
    source: { type: "string", default: "lighthouse" },
  },
});

const gradeDir = gradeDirFor(args.folder ?? args.grade);
const gradeNumber = Number(args.grade.match(/\d+/)?.[0]);
if (!gradeNumber) fail(`can't read a grade number from "${args.grade}"`);

const db = connect({ real: args.real });

const familyId = await resolveFamily(db, args["family-code"]);
console.log(`Family: ${familyId}\n`);

// ---------- import ----------

const chapters = chaptersFor(gradeDir, { subjects: list(args.subjects), chapters: list(args.chapters) });
let imported = 0;
let skipped = 0;

let listed = 0;
for (const ch of chapters) {
  const id = `${familyId}__${ch.contentId}`;
  const label = `${ch.subject} / ${ch.stem}`;
  const base = {
    family_id: familyId,
    grade_number: gradeNumber,
    grade_label: args.grade,
    subject: ch.subject,
    chapter: ch.chapter,
    title: ch.title,
    order: ch.order,
    content_id: ch.contentId,
    source: args.source,
    imported_at: FieldValue.serverTimestamp(),
  };
  const chapterRef = db.collection("curriculum_chapters").doc(id);
  const bankRef = db.collection("curriculum_banks").doc(id);

  const bank = existsSync(ch.bankFile) ? JSON.parse(readFileSync(ch.bankFile, "utf8")) : null;
  const problems = bank ? checkBank(bank) : [];
  if (!bank || problems.length) {
    if (problems.length) {
      skipped++;
      console.log(`✗ ${label}: bank has ${problems.length} problem(s), listed without questions. Run npm run bank:check.`);
    }
    const batch = db.batch();
    batch.set(chapterRef, {
      ...base, source_hash: "", summary: "", skills: [], question_count: 0,
      level_counts: { "1": 0, "2": 0, "3": 0 }, reviewed: false, generated_by: "",
    });
    batch.delete(bankRef);
    await batch.commit();
    listed++;
    continue;
  }

  const levelCounts = { 1: 0, 2: 0, 3: 0 };
  for (const q of bank.questions) levelCounts[q.level]++;
  const batch = db.batch();
  batch.set(chapterRef, {
    ...base,
    chapter: bank.chapter,
    title: bank.title ?? bank.chapter,
    source_hash: bank.source_hash,
    summary: bank.summary,
    skills: bank.skills,
    question_count: bank.questions.length,
    level_counts: { "1": levelCounts[1], "2": levelCounts[2], "3": levelCounts[3] },
    reviewed: Boolean(bank.reviewed),
    generated_by: bank.model ?? "unknown",
  });
  batch.set(bankRef, {
    family_id: familyId,
    questions: bank.questions.map((q) => ({
      id: q.id,
      skill_id: q.skill_id,
      level: q.level,
      type: q.type,
      question: q.question,
      options: q.options ?? [],
      correctAnswer: q.correctAnswer,
      acceptableKeywords: q.acceptableKeywords ?? [],
      explanation: q.explanation ?? "",
      pages: q.pages ?? [],
    })),
  });
  await batch.commit();
  imported++;
  console.log(`✓ ${label}: ${bank.questions.length} questions`);
}

console.log(`\nImported ${imported} chapter(s) with questions, ${listed} listed without questions yet${skipped ? ` (${skipped} with bank problems)` : ""}.`);
process.exit(skipped ? 1 : 0);
