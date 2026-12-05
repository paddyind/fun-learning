#!/usr/bin/env node
/**
 * Upcoming tests entered in the app, and which of their chapters still need
 * practice questions. This is how a test's portions reach the question-bank
 * workflow on demand (docs/curriculum-sources.md).
 *
 *   npm run -s tests:pending                 # local emulator, the only family
 *   npm run -s tests:pending -- --real       # home host
 *
 * Prints JSON on stdout: [{ student, grade, title, subject, date, days, notes,
 *   chapters: [{ subject, chapter, content_id, has_questions }] }]
 */
import { parseArgs } from "node:util";
import { connect, resolveFamily } from "./firestore.mjs";

const { values: args } = parseArgs({
  options: { real: { type: "boolean", default: false }, "family-code": { type: "string" } },
});

const db = connect({ real: args.real });
const familyId = await resolveFamily(db, args["family-code"]);

const today = new Date();
const startOfToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
const daysUntil = (d) => {
  const [y, m, day] = d.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, day) - startOfToday) / 86_400_000);
};

const profiles = await db.collection("profiles").where("family_id", "==", familyId).get();
const out = [];
for (const p of profiles.docs) {
  const tests = await db.collection("assessments").where("profile_id", "==", p.id).get();
  for (const t of tests.docs) {
    const a = t.data();
    const days = daysUntil(a.date);
    if (days < 0) continue;
    const chapters = [];
    for (const id of a.chapter_ids ?? []) {
      const c = (await db.collection("curriculum_chapters").doc(id).get()).data();
      if (c) chapters.push({ subject: c.subject, chapter: c.chapter, content_id: c.content_id, has_questions: c.question_count > 0 });
    }
    out.push({ student: p.data().name, grade: p.data().grade, title: a.title, subject: a.subject, date: a.date, days, notes: a.notes ?? "", chapters });
  }
}
out.sort((x, y) => x.days - y.days);
console.log(JSON.stringify(out, null, 2));
