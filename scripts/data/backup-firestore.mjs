#!/usr/bin/env node
/**
 * Backup of every Firestore collection as one JSON file (ROADMAP A6). Works on
 * the free Spark plan, where `gcloud firestore export` isn't available.
 *
 *   npm run -s backup:firestore -- --out <file>      # local emulator
 *   npm run -s backup:firestore -- --real --out <file>   # home host
 *   npm run -s backup:firestore -- --auto --stdout   # whichever this machine uses (cm backup)
 *
 * The file holds family data: keep it outside the repo. A full backup reads
 * every document once, so run it daily at most on Spark (50k reads a day).
 */
import { parseArgs } from "node:util";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect } from "../curriculum/firestore.mjs";
import { fail } from "../curriculum/bank-lib.mjs";
import { dumpAll, SNAPSHOT_VERSION } from "./snapshot.mjs";

const { values: args } = parseArgs({
  options: {
    real: { type: "boolean", default: false },
    auto: { type: "boolean", default: false },
    database: { type: "string" },
    out: { type: "string" },
    stdout: { type: "boolean", default: false },
  },
});
if (!args.out && !args.stdout) fail("give --out <file> or --stdout");
if (args.out && resolve(args.out).startsWith(resolve("."))) fail("write backups outside the repo: they hold family data");

// --auto: real Firestore on the home host, the emulator on a dev machine.
if (args.auto) args.real = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== "true";
const db = connect({ real: args.real, database: args.database });
const collections = await dumpAll(db);
const json = JSON.stringify({
  kind: "fun-learning-firestore-backup",
  version: SNAPSHOT_VERSION,
  taken_at: new Date().toISOString(),
  real: args.real,
  collections,
});
const counts = Object.entries(collections).map(([c, d]) => `${c} ${Object.keys(d).length}`).join(", ");
if (args.stdout) process.stdout.write(json);
else writeFileSync(args.out, json, { mode: 0o600 });
console.error(`Backed up: ${counts}`);
