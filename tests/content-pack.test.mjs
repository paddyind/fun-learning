import test from "node:test";
import assert from "node:assert/strict";
import { datedFolder, gradesToImport, latestGradeFolders, machineName, parseGradeFolder, stamp, versionLabel } from "../scripts/content/pack.mjs";

test("grade folders: the full download and dated copies", () => {
  assert.deepEqual(parseGradeFolder("Grade 3"), { grade: "Grade 3", version: null });
  assert.deepEqual(parseGradeFolder("Grade 3 – 2026-12-12 093000"), { grade: "Grade 3", version: "2026-12-12 093000" });
  assert.equal(parseGradeFolder("Kids pages"), null);
  assert.equal(parseGradeFolder("Grade 3 (1)"), null);
});

test("the newest dated copy of each grade wins over older ones and the plain folder", () => {
  const latest = latestGradeFolders([
    "Grade 6",
    "Grade 3 – 2026-12-10 080000",
    "Grade 3 – 2026-12-12 093000",
    "Grade 3",
    "Kids pages",
    "Grade 10 – 2027-04-01 100000",
  ]);
  assert.deepEqual(latest.map((g) => g.folder), ["Grade 3 – 2026-12-12 093000", "Grade 6", "Grade 10 – 2027-04-01 100000"]);
});

test("only dated folders not imported yet are new; the Mac's working copy never is", () => {
  assert.deepEqual(gradesToImport(latestGradeFolders(["Grade 3"]), {}), []);
  const latest = latestGradeFolders(["Grade 3 – 2026-12-12 093000", "Grade 6 – 2026-12-01 100000"]);
  assert.deepEqual(gradesToImport(latest, { "Grade 6": "Grade 6 – 2026-12-01 100000", "Grade 3": "Grade 3 – 2026-12-10 080000" }), ["Grade 3"]);
  assert.deepEqual(gradesToImport(latest, {}), ["Grade 3", "Grade 6"]);
});

test("names and labels", () => {
  const d = new Date(2026, 11, 2, 7, 5, 9);
  assert.equal(stamp(d), "2026-12-02 070509");
  assert.equal(datedFolder("Grade 3", d), "Grade 3 – 2026-12-02 070509");
  assert.equal(versionLabel("2026-12-02 070509"), "2 Dec 2026, 07:05");
  assert.equal(versionLabel(null), "");
  assert.equal(machineName("Padmas-MacBook-Pro.local"), "padmas-macbook-pro");
  assert.equal(machineName(""), "machine");
});
