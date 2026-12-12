#!/usr/bin/env node
/**
 * Books (ROADMAP P8a): import the newest questions found in this computer's
 * books folder (CURRICULUM_DIR) for one family. The same as the Import button
 * on Family → Books. Per grade it takes the newest dated copy
 * ("Grade 3 – 2026-12-12 093000") not imported yet; --all also takes plain
 * "Grade 3" folders (the Mac's working copy).
 *
 *   npm run -s books:import                          # only what's new
 *   npm run -s books:import -- --all                 # every grade again
 *   add -- --family-code ABC-234 when there are several families; --json for the app
 *
 * Real Firestore when this computer doesn't emulate (the home computer).
 * Every import is logged in <books folder>/_app/.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { contentRoot } from "../curriculum/bank-lib.mjs";
import { appendLog, readState, writeState } from "./log.mjs";
import { gradesToImport, latestGradeFolders, machineName } from "./pack.mjs";

const { values: args } = parseArgs({
  options: {
    "family-code": { type: "string" },
    all: { type: "boolean", default: false },
    json: { type: "boolean", default: false },
  },
});

const root = contentRoot();
const machine = machineName(process.env.CONTENT_MACHINE || hostname());
const state = readState(root, machine);
if (state.running && Date.now() - Date.parse(state.running.since) < 30 * 60 * 1000) {
  console.error(`An import is already running (since ${state.running.since}).`);
  process.exit(1);
}
const latest = latestGradeFolders(readdirSync(root).filter((d) => existsSync(join(root, d, "index.json"))));
const wanted = args.all ? latest.map((g) => g.grade) : gradesToImport(latest, state.imported ?? {});
writeState(root, machine, { running: { action: "import", since: new Date().toISOString() } });

const real = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== "true";
const importer = join(dirname(fileURLToPath(import.meta.url)), "..", "curriculum", "import-bank.mjs");
const results = latest
  .filter((g) => wanted.includes(g.grade))
  .map((g) => {
    const res = spawnSync(
      process.execPath,
      [importer, "--grade", g.grade, "--folder", g.folder, ...(args["family-code"] ? ["--family-code", args["family-code"]] : []), ...(real ? ["--real"] : [])],
      { encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024 },
    );
    const summary = `${res.stdout ?? ""}\n${res.stderr ?? ""}`.trim().split("\n").slice(-3).join("\n");
    return { grade: g.grade, folder: g.folder, ok: res.status === 0, summary };
  });

const at = new Date().toISOString();
const imported = { ...(state.imported ?? {}) };
for (const r of results) if (r.ok) imported[r.grade] = r.folder;
const ok = results.every((r) => r.ok);
const next = writeState(root, machine, {
  running: null,
  imported,
  // A run with nothing new keeps the last real import on record.
  ...(results.length ? { last_import: { at, ok, grades: results.map(({ grade, folder, ok }) => ({ grade, folder, ok })) } } : {}),
});
if (results.length) appendLog(root, machine, { at, action: "import", ok, grades: results.map(({ grade, folder, ok }) => ({ grade, folder, ok })) });

if (args.json) console.log(JSON.stringify({ ok, ...next, results }));
else {
  if (!results.length) console.log("Nothing new to import (add --all to import every grade again).");
  for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.grade} from "${r.folder}"\n${r.summary}\n`);
}
process.exit(ok ? 0 : 1);
