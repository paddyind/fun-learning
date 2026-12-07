/**
 * Admin-SDK connection for the curriculum scripts. Dev machines
 * (NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true) talk to the local emulator;
 * real Firestore needs --real on a machine configured for it, so a dev
 * machine can't touch the family's real data by accident.
 */
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { fail } from "./bank-lib.mjs";

/**
 * `database` picks a named database, on the emulator only: a scratch place to
 * test a restore or a progress move without touching the dev data.
 */
export function connect({ real = false, database } = {}) {
  const emulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
  if (database && (real || !emulator)) fail("--database only works against the local emulator");
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) fail("no Firebase project id in .env.local");

  if (emulator && !real) {
    process.env.FIRESTORE_EMULATOR_HOST ||= "localhost:8080";
    process.env.GOOGLE_CLOUD_PROJECT ||= projectId;
    process.env.METADATA_SERVER_DETECTION ||= "none"; // no cloud metadata probe (or its warning) on a dev machine
    initializeApp({ projectId });
    console.error(`Target: local emulator (${process.env.FIRESTORE_EMULATOR_HOST}), project ${projectId}${database ? `, database ${database}` : ""}`);
    if (database) return getFirestore(database);
  } else if (real && !emulator) {
    delete process.env.FIRESTORE_EMULATOR_HOST;
    initializeApp({
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });
    console.error(`Target: REAL Firestore, project ${projectId}`);
  } else if (real) {
    fail("--real given, but this machine uses the emulator (NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true). Run it on the home host.");
  } else {
    fail("this machine uses real Firestore; add --real if you mean to use it.");
  }
  return getFirestore();
}

/** The family to work on: by --family-code, or the only family there is. */
export async function resolveFamily(db, rawCode) {
  if (rawCode) {
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const familyId = (await db.collection("family_codes").doc(code).get()).data()?.family_id;
    if (!familyId) fail(`no family has the code ${rawCode}`);
    return familyId;
  }
  const families = await db.collection("families").limit(2).get();
  if (families.size === 1) return families.docs[0].id;
  fail(families.size === 0 ? "no families yet: sign in as a parent first" : "several families: pass --family-code (from the Family page)");
}
