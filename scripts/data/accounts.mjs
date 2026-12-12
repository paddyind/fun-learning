#!/usr/bin/env node
/**
 * Sign-in accounts (Firebase Authentication) for the people already in the
 * database. Accounts made before 2026-12-13 signed in through Keycloak; this
 * gives each of them a Firebase login with the SAME user id, so their family,
 * profiles and progress need no change.
 *
 *   npm run -s accounts                                   # who has a login (emulator)
 *   npm run -s accounts -- --real                         # the same, real data (home host / production)
 *   npm run -s accounts -- --set "<user id>=<username>:<password>" [--set ...] [--real]
 *
 * The username is what they type to sign in (kids: letters and numbers;
 * parents may use an email instead). Running --set again changes the
 * username or password. Kids' passwords can also be set by a parent on the
 * Family page, once the parent can sign in.
 */
import { parseArgs } from "node:util";
import { getAuth } from "firebase-admin/auth";
import { connect } from "../curriculum/firestore.mjs";
import { fail } from "../curriculum/bank-lib.mjs";
import { loginEmail, loginName, loginProblem } from "../../lib/login.ts";

const { values: args } = parseArgs({
  options: { real: { type: "boolean", default: false }, set: { type: "string", multiple: true, default: [] } },
});
if (!args.real) process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "localhost:9099";
const db = connect({ real: args.real });
const auth = getAuth();

for (const spec of args.set) {
  const m = spec.match(/^([^=]+)=([^:]+):(.+)$/);
  if (!m) fail(`--set wants "<user id>=<username>:<password>", got "${spec.replace(/:.*/, ":***")}"`);
  const [, uid, name, password] = m;
  const email = loginEmail(name);
  if (!email) fail(`${name}: ${loginProblem(name)}`);
  if (password.length < 6) fail(`${name}: passwords need at least 6 characters`);
  if (!(await db.collection("users").doc(uid).get()).exists) fail(`no user ${uid} in the database (see the list without --set)`);
  const existing = await auth.getUser(uid).catch(() => null);
  if (existing) await auth.updateUser(uid, { email, password });
  else await auth.createUser({ uid, email, password });
  console.error(`${existing ? "Updated" : "Created"} the login "${loginName(email)}" for ${uid}`);
}

const users = await db.collection("users").get();
const profiles = await db.collection("profiles").get();
const owned = new Map();
for (const p of profiles.docs) owned.set(p.data().owner_user_id, [...(owned.get(p.data().owner_user_id) ?? []), p.data().name]);
const logins = users.size ? (await auth.getUsers(users.docs.map((d) => ({ uid: d.id })))).users : [];
// The old sign-in bridge left Firebase users with these ids but no email: not a login yet.
const loginOf = new Map(logins.filter((u) => u.email).map((u) => [u.uid, loginName(u.email)]));

console.log(`\n${"user id".padEnd(38)} ${"role".padEnd(9)} ${"name".padEnd(16)} ${"profiles".padEnd(24)} signs in as`);
for (const d of users.docs) {
  const u = d.data();
  console.log(
    `${d.id.padEnd(38)} ${String(u.role).padEnd(9)} ${String(u.display_name ?? "").slice(0, 15).padEnd(16)} ${(owned.get(d.id) ?? []).join(", ").slice(0, 23).padEnd(24)} ${loginOf.get(d.id) ?? "(no login yet)"}`,
  );
}
const missing = users.docs.filter((d) => !loginOf.has(d.id));
if (missing.length) {
  console.log(`\nTo give someone a login (pick the username; at least 6 characters for the password):`);
  for (const d of missing.slice(0, 3)) console.log(`  npm run -s accounts -- --set "${d.id}=<username>:<password>"${args.real ? " --real" : ""}`);
}
