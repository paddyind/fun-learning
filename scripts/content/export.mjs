#!/usr/bin/env node
/**
 * Books (ROADMAP P8a), on the Mac: make the small dated copy of a grade that
 * the home computer needs: its chapter list and question banks (~1 MB), no
 * PDFs. Upload that folder to the family's Google Drive in the browser
 * (New → Folder upload), then on the home computer download it into its books
 * folder and click Import on Family → Books.
 *
 *   npm run -s books:export                     # every grade
 *   npm run -s books:export -- --grade "Grade 3"
 *
 * Writes to EXPORT_DIR (default ~/Documents/Fun Learning Books) as
 * "Grade 3 – 2026-12-12 093000". Banks with problems (bank:check) are left
 * out and listed. Every export is logged in <books folder>/_app/.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chaptersFor, checkBank, contentRoot, fail } from "../curriculum/bank-lib.mjs";
import { appendLog } from "./log.mjs";
import { datedFolder, machineName, parseGradeFolder } from "./pack.mjs";

const { values: args } = parseArgs({ options: { grade: { type: "string" } } });
const root = contentRoot();
const machine = machineName(process.env.CONTENT_MACHINE || hostname());
const outRoot = (process.env.EXPORT_DIR || "~/Documents/Fun Learning Books").replace(/^~/, homedir());

const grades = readdirSync(root)
  .filter((d) => parseGradeFolder(d)?.version === null && existsSync(join(root, d, "index.json")))
  .filter((d) => !args.grade || d === args.grade)
  .sort();
if (!grades.length) fail(args.grade ? `no "${args.grade}" folder with index.json in ${root}` : `no grade folders in ${root}`);

mkdirSync(outRoot, { recursive: true });
const now = new Date();
for (const grade of grades) {
  const src = join(root, grade);
  const dest = join(outRoot, datedFolder(grade, now));
  const chapters = chaptersFor(src, { subjects: [...new Set(JSON.parse(readFileSync(join(src, "index.json"), "utf8")).map((b) => b.subject))] });
  let banks = 0;
  const skipped = [];
  mkdirSync(dest, { recursive: true });
  cpSync(join(src, "index.json"), join(dest, "index.json"));
  for (const c of chapters) {
    if (!existsSync(c.bankFile)) continue;
    const problems = checkBank(JSON.parse(readFileSync(c.bankFile, "utf8")));
    if (problems.length) {
      skipped.push(`${c.subject} – ${c.stem}: ${problems[0]}`);
      continue;
    }
    const to = join(dest, "_bank", c.subject, `${c.stem}.json`);
    mkdirSync(join(dest, "_bank", c.subject), { recursive: true });
    cpSync(c.bankFile, to);
    banks += 1;
  }
  appendLog(root, machine, { action: "export", grade, folder: dest.split("/").pop(), chapters: chapters.length, banks, skipped });
  console.log(`✓ ${dest}\n  ${chapters.length} chapters, ${banks} with questions${skipped.length ? `; left out (fix with bank:check): ${skipped.join("; ")}` : ""}`);
}
console.log(`\nNext: drive.google.com → your folder → New → Folder upload → pick the folder(s) above.\nOn the home computer: download it into the books folder, then Family → Books → Import.`);
