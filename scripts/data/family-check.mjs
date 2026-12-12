#!/usr/bin/env node
/**
 * Read-only: who is in the family, which login opens which profile, and how
 * much progress each profile holds. For "the kid signs in but sees no
 * progress". Changes nothing.
 *
 *   npm run -s family:check              # Mac (emulator)
 *   npm run -s family:check -- --real    # home host (real Firestore)
 */
import { parseArgs } from "node:util";
import { connect } from "../curriculum/firestore.mjs";

const { values: args } = parseArgs({ options: { real: { type: "boolean", default: false } } });
const db = connect({ real: args.real });

const users = Object.fromEntries((await db.collection("users").get()).docs.map((d) => [d.id, d.data()]));
const short = (id) => (id ? id.slice(0, 8) : "-");
const login = (id) => (users[id] ? `${users[id].role} "${users[id].display_name}" (${short(id)})` : `no user record (${short(id)})`);
const owned = new Set();

for (const f of (await db.collection("families").get()).docs) {
  const guardians = f.data().guardian_user_ids ?? [];
  console.log(`\nFamily ${short(f.id)}  code ${f.data().join_code}  parents: ${guardians.map(login).join(", ")}`);
  const profiles = await db.collection("profiles").where("family_id", "==", f.id).get();
  for (const p of profiles.docs) {
    const d = p.data();
    owned.add(d.owner_user_id);
    const count = async (c) => (await db.collection(c).where("profile_id", "==", p.id).count().get()).data().count;
    const [quizzes, chapters] = [await count("quiz_results"), await count("chapter_progress")];
    console.log(
      `  "${d.name}"  ${d.grade}  XP ${d.xp_points ?? 0}  quizzes ${quizzes}  chapters ${chapters}  profile ${short(p.id)}\n` +
        `      opened by: ${guardians.includes(d.owner_user_id) ? "the parent (no kid login)" : login(d.owner_user_id)}`,
    );
  }
}
const loose = Object.entries(users).filter(([id, u]) => u.role === "learner" && !owned.has(id));
for (const [id, u] of loose) console.log(`\nKid login with no profile: "${u.display_name}" (${short(id)}), family ${short(u.family_id)}`);
const noFamily = (await db.collection("profiles").where("family_id", "==", null).get()).docs;
for (const p of noFamily) console.log(`\nProfile not linked to a family: "${p.data().name}", opened by ${login(p.data().owner_user_id)}`);
