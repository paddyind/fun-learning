#!/usr/bin/env node
/**
 * Import a grade's question banks into Firestore for one family.
 *
 *   npm run bank:import -- --grade "Grade 3"                       # local emulator, the only family
 *   npm run bank:import -- --grade "Grade 3" --family-code ABC-234 # pick the family by its code
 *   npm run bank:import -- --grade "Grade 3" --real                # home host: real Firestore
 *
 * Each chapter becomes curriculum_chapters/{family}__{content_id} (list data)
 * plus curriculum_banks/{same id} (the questions). Re-running replaces them.
 * Banks with problems (see `npm run bank:check`) are skipped, not imported.
 *
 * Talks to the emulator when NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true (dev
 * machines). Real Firestore needs --real and the FIREBASE_ADMIN_* service
 * account, so a dev machine can't write to the family's data by accident.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { chaptersFor, checkBank, fail, gradeDirFor, list } from "./bank-lib.mjs";

const { values: args } = parseArgs({
  options: {
    grade: { type: "string" },
    subjects: { type: "string" },
    chapters: { type: "string" },
    "family-code": { type: "string" },
    real: { type: "boolean", default: false },
    source: { type: "string", default: "lighthouse" },
  },
});

const gradeDir = gradeDirFor(args.grade);
const gradeNumber = Number(args.grade.match(/\d+/)?.[0]);
if (!gradeNumber) fail(`can't read a grade number from "${args.grade}"`);

// ---------- connect ----------

const emulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) fail("no Firebase project id in .env.local");

if (emulator && !args.real) {
  process.env.FIRESTORE_EMULATOR_HOST ||= "localhost:8080";
  initializeApp({ projectId });
  console.log(`Target: local emulator (${process.env.FIRESTORE_EMULATOR_HOST}), project ${projectId}`);
} else if (args.real && !emulator) {
  delete process.env.FIRESTORE_EMULATOR_HOST;
  initializeApp({
    credential: cert({
      projectId,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
  console.log(`Target: REAL Firestore, project ${projectId}`);
} else if (args.real) {
  fail("--real given, but this machine uses the emulator (NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true). Run it on the home host.");
} else {
  fail("this machine uses real Firestore; add --real if you mean to import there.");
}
const db = getFirestore();

// ---------- which family ----------

async function resolveFamily() {
  const raw = args["family-code"];
  if (raw) {
    const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const familyId = (await db.collection("family_codes").doc(code).get()).data()?.family_id;
    if (!familyId) fail(`no family has the code ${raw}`);
    return familyId;
  }
  const families = await db.collection("families").limit(2).get();
  if (families.size === 1) return families.docs[0].id;
  fail(families.size === 0 ? "no families yet: sign in as a parent first" : "several families: pass --family-code (from the Family page)");
}

const familyId = await resolveFamily();
console.log(`Family: ${familyId}\n`);

// ---------- import ----------

const chapters = chaptersFor(gradeDir, { subjects: list(args.subjects), chapters: list(args.chapters) });
let imported = 0;
let skipped = 0;

for (const ch of chapters) {
  if (!existsSync(ch.bankFile)) continue;
  const label = `${ch.subject} / ${ch.stem}`;
  const bank = JSON.parse(readFileSync(ch.bankFile, "utf8"));
  const problems = checkBank(bank);
  if (problems.length) {
    skipped++;
    console.log(`✗ ${label}: not imported, ${problems.length} problem(s). Run npm run bank:check.`);
    continue;
  }

  const id = `${familyId}__${bank.content_id}`;
  const levelCounts = { 1: 0, 2: 0, 3: 0 };
  for (const q of bank.questions) levelCounts[q.level]++;

  const batch = db.batch();
  batch.set(db.collection("curriculum_chapters").doc(id), {
    family_id: familyId,
    grade_number: gradeNumber,
    grade_label: args.grade,
    subject: bank.subject,
    chapter: bank.chapter,
    title: bank.title ?? bank.chapter,
    order: ch.order,
    content_id: bank.content_id,
    source: args.source,
    source_hash: bank.source_hash,
    summary: bank.summary,
    skills: bank.skills,
    question_count: bank.questions.length,
    level_counts: { "1": levelCounts[1], "2": levelCounts[2], "3": levelCounts[3] },
    reviewed: Boolean(bank.reviewed),
    generated_by: bank.model ?? "unknown",
    imported_at: FieldValue.serverTimestamp(),
  });
  batch.set(db.collection("curriculum_banks").doc(id), {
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

console.log(`\nImported ${imported} chapter(s)${skipped ? `, skipped ${skipped} with problems` : ""}.`);
process.exit(skipped ? 1 : 0);
