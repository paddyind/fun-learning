/**
 * Books (ROADMAP P8a): the books folder's own small records, kept in
 * <books folder>/_app/ so they travel with it: a log per month and machine
 * (every export and import: when, where, which folder, how many chapters) and
 * what this computer last imported per grade.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = (root) => {
  const d = join(root, "_app");
  mkdirSync(d, { recursive: true });
  return d;
};

export function appendLog(root, machine, entry) {
  const at = entry.at ?? new Date().toISOString();
  appendFileSync(join(dir(root), `log-${at.slice(0, 7)}-${machine}.jsonl`), JSON.stringify({ at, machine, ...entry }) + "\n");
}

/** The newest log entries of every machine whose log is in this folder. */
export function readLog(root, limit = 20) {
  const d = join(root, "_app");
  if (!existsSync(d)) return [];
  const out = [];
  for (const f of readdirSync(d).filter((f) => /^log-.+\.jsonl$/.test(f))) {
    for (const line of readFileSync(join(d, f), "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line));
      } catch {
        // half-written line from an interrupted run
      }
    }
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, limit);
}

const stateFile = (root, machine) => join(dir(root), `state-${machine}.json`);

/** { imported: { "Grade 3": "<folder>" }, running: {...} | null, last_import: {...} } */
export function readState(root, machine) {
  try {
    return JSON.parse(readFileSync(stateFile(root, machine), "utf8"));
  } catch {
    return { imported: {} };
  }
}
export function writeState(root, machine, patch) {
  const next = { imported: {}, ...readState(root, machine), ...patch, updated_at: new Date().toISOString() };
  writeFileSync(stateFile(root, machine), JSON.stringify(next, null, 2) + "\n");
  return next;
}
