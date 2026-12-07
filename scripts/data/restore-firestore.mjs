#!/usr/bin/env node
/**
 * Restore a backup from backup-firestore.mjs into an EMPTY database
 * (ROADMAP A6). It never overwrites: if any collection in the backup already
 * has documents in the target, it stops.
 *
 *   npm run -s restore:firestore -- <file>                       # local emulator
 *   npm run -s restore:firestore -- <file> --database scratch1  # emulator, a scratch database
 *   npm run -s restore:firestore -- <file> --real                # home host, after a rebuild
 */
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { connect } from "../curriculum/firestore.mjs";
import { fail } from "../curriculum/bank-lib.mjs";
import { writeDocs } from "./snapshot.mjs";

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { real: { type: "boolean", default: false }, database: { type: "string" } },
});
const file = positionals[0] ?? fail("give the backup file");
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.kind !== "fun-learning-firestore-backup") fail(`${file} isn't a fun-learning Firestore backup`);

const db = connect({ real: args.real, database: args.database });
for (const name of Object.keys(backup.collections)) {
  const existing = await db.collection(name).limit(1).get();
  if (!existing.empty) fail(`${name} already has documents here; restore only goes into an empty database`);
}
const writes = Object.entries(backup.collections).flatMap(([name, docs]) =>
  Object.entries(docs).map(([id, data]) => [`${name}/${id}`, data]),
);
await writeDocs(db, writes);
console.error(`Restored ${writes.length} documents from ${backup.taken_at}`);
