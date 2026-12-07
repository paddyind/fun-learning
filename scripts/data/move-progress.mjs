#!/usr/bin/env node
/**
 * Carry the kids' progress from one machine to another (ROADMAP A7): the Mac
 * pilot (emulator) to the home host (real Firestore). The two machines have
 * different Keycloak users and family ids, so nothing is copied as is:
 * profiles are matched by name and every id is remapped.
 *
 * On the Mac:
 *   npm run -s progress:move -- --export ~/fl-progress.json
 * On the home host, after the parent and kids have signed up and linked, and
 * both grades' banks are imported (chapters must exist):
 *   npm run -s progress:move -- --import ~/fl-progress.json --real               # dry run: shows the plan
 *   npm run -s progress:move -- --import ~/fl-progress.json --real --apply
 *   ... --map "Kiddo=Kabir,Sunny=Anya"   when a kid's profile name changed
 *
 * Moves per kid: XP (added), streak (the higher one), subjects, AI-quiz
 * materials, quiz results (practice and mock history), chapter progress and
 * tests. A profile that already received a move is refused, so it can't run
 * twice. The export file holds family data: keep it outside the repo and
 * delete it afterwards.
 */
import { parseArgs } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect, resolveFamily } from "../curriculum/firestore.mjs";
import { fail } from "../curriculum/bank-lib.mjs";
import { toPlain, writeDocs } from "./snapshot.mjs";

const { values: args } = parseArgs({
  options: {
    export: { type: "string" },
    import: { type: "string" },
    apply: { type: "boolean", default: false },
    map: { type: "string" },
    real: { type: "boolean", default: false },
    database: { type: "string" },
    "family-code": { type: "string" },
  },
});
if (!!args.export === !!args.import) fail("give either --export <file> or --import <file>");
for (const f of [args.export, args.import].filter(Boolean))
  if (resolve(f).startsWith(resolve("."))) fail("keep the progress file outside the repo: it holds family data");

const PER_PROFILE = ["subjects", "study_materials", "quiz_results", "chapter_progress", "assessments"];
const db = connect({ real: args.real, database: args.database });
const familyId = await resolveFamily(db, args["family-code"]);

if (args.export) {
  const profiles = await db.collection("profiles").where("family_id", "==", familyId).get();
  const out = { kind: "fun-learning-progress", version: 1, taken_at: new Date().toISOString(), family_id: familyId, profiles: {} };
  for (const p of profiles.docs) {
    const entry = { profile: toPlain(p.data()) };
    for (const c of PER_PROFILE) {
      const snap = await db.collection(c).where("profile_id", "==", p.id).get();
      entry[c] = Object.fromEntries(snap.docs.map((d) => [d.id, toPlain(d.data())]));
    }
    out.profiles[p.id] = entry;
    console.error(`${p.data().name}: ${PER_PROFILE.map((c) => `${c} ${Object.keys(entry[c]).length}`).join(", ")}`);
  }
  writeFileSync(args.export, JSON.stringify(out), { mode: 0o600 });
  console.error(`Wrote ${args.export}. Copy it to the home host, run --import there, then delete it.`);
  process.exit(0);
}

// ---------- import ----------
const src = JSON.parse(readFileSync(args.import, "utf8"));
if (src.kind !== "fun-learning-progress") fail(`${args.import} isn't a progress export`);
if (src.family_id === familyId) fail("this is the same family the export came from; nothing to move");

const nameMap = Object.fromEntries(
  (args.map ?? "").split(",").filter(Boolean).map((pair) => pair.split("=").map((s) => s.trim())),
);
const targets = (await db.collection("profiles").where("family_id", "==", familyId).get()).docs;
const byName = new Map(targets.map((d) => [d.data().name.trim().toLowerCase(), d]));
const chapterId = (id) => (id ? `${familyId}__${id.split("__").slice(1).join("__")}` : id);
const newId = (c) => db.collection(c).doc().id;

const writes = [];
const missingChapters = new Set();
async function chapterExists(id) {
  if (missingChapters.has(id)) return false;
  const ok = (await db.collection("curriculum_chapters").doc(id).get()).exists;
  if (!ok) missingChapters.add(id);
  return ok;
}

for (const [srcId, entry] of Object.entries(src.profiles)) {
  const srcName = entry.profile.name;
  const wanted = (nameMap[srcName] ?? srcName).trim().toLowerCase();
  const target = byName.get(wanted);
  if (!target) {
    console.error(`- ${srcName}: no profile named "${nameMap[srcName] ?? srcName}" here; skipped (use --map "${srcName}=<name>")`);
    continue;
  }
  const t = target.data();
  if (t.moved_from) fail(`${t.name} already received a move (from ${t.moved_from}); stopping so nothing is doubled`);
  const tp = target.id;
  const owner = t.owner_user_id;

  // Subjects: reuse the target's subject with the same name (new profiles get defaults).
  const theirs = (await db.collection("subjects").where("profile_id", "==", tp).get()).docs;
  const subjectByName = new Map(theirs.map((d) => [d.data().name, d.id]));
  const subjectMap = {};
  for (const [id, s] of Object.entries(entry.subjects)) {
    const existing = subjectByName.get(s.name);
    if (existing) subjectMap[id] = existing;
    else {
      subjectMap[id] = newId("subjects");
      writes.push([`subjects/${subjectMap[id]}`, { ...s, profile_id: tp }]);
    }
  }
  const subject = (id) => (id && !id.startsWith("school:") ? subjectMap[id] ?? id : id);

  const materialMap = {};
  for (const [id, m] of Object.entries(entry.study_materials)) {
    materialMap[id] = newId("study_materials");
    writes.push([`study_materials/${materialMap[id]}`, { ...m, profile_id: tp, subject_id: subject(m.subject_id) }]);
  }

  const testMap = {};
  for (const [id, a] of Object.entries(entry.assessments)) {
    testMap[id] = newId("assessments");
    const chapters = (a.chapter_ids ?? []).map(chapterId);
    for (const c of chapters) await chapterExists(c);
    writes.push([`assessments/${testMap[id]}`, { ...a, profile_id: tp, chapter_ids: chapters, created_by: owner }]);
  }

  let progress = 0;
  for (const cp of Object.values(entry.chapter_progress)) {
    const ch = chapterId(cp.chapter_id);
    if (!(await chapterExists(ch))) continue;
    const docId = `${tp}__${ch}`;
    if ((await db.collection("chapter_progress").doc(docId).get()).exists) {
      console.error(`  ${t.name}: already has progress on ${ch}; kept the existing one`);
      continue;
    }
    writes.push([`chapter_progress/${docId}`, { ...cp, profile_id: tp, chapter_id: ch }]);
    progress++;
  }

  const results = Object.values(entry.quiz_results);
  for (const r of results) {
    const moved = { ...r, profile_id: tp, subject_id: subject(r.subject_id) };
    if (r.chapter_id) moved.chapter_id = chapterId(r.chapter_id);
    if (r.assessment_id) moved.assessment_id = testMap[r.assessment_id] ?? r.assessment_id;
    if (r.material_id) moved.material_id = materialMap[r.material_id] ?? r.material_id;
    writes.push([`quiz_results/${newId("quiz_results")}`, moved]);
  }

  const xp = (t.xp_points ?? 0) + (entry.profile.xp_points ?? 0);
  const streak = Math.max(t.streak_days ?? 0, entry.profile.streak_days ?? 0);
  writes.push([`profiles/${tp}`, { ...toPlain(t), xp_points: xp, streak_days: streak, moved_from: srcId, moved_at: { __ts: new Date().toISOString() } }]);
  console.error(
    `- ${srcName} -> ${t.name}: XP ${t.xp_points ?? 0} -> ${xp}, streak ${streak}, ${results.length} results, ` +
      `${progress} chapters, ${Object.keys(testMap).length} tests, ${Object.keys(materialMap).length} materials`,
  );
}

if (missingChapters.size)
  console.error(`  Not on this host yet (import the banks first, or this progress is dropped): ${[...missingChapters].join(", ")}`);
if (!writes.length) fail("nothing to move");
if (!args.apply) {
  console.error(`Dry run: ${writes.length} writes planned. Add --apply to write them.`);
  process.exit(0);
}
await writeDocs(db, writes);
console.error(`Moved: ${writes.length} documents written. Delete ${args.import} now.`);
