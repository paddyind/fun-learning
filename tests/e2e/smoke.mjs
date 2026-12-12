#!/usr/bin/env node
/**
 * End-to-end smoke test (ROADMAP A5), against the running dev stack on the Mac
 * (app on :3000, Firebase Auth and Firestore emulators on :9099 and :8080):
 * a new kid signs up, joins the family, finishes a Grade 3 practice round and
 * finds it in My history. Everything it created in Firestore is removed at the
 * end, sign-in account included, so the family's test accounts are untouched.
 *
 *   npm i --no-save playwright   # once
 *   npm run -s test:smoke        # add -- --headed to watch
 *
 * The deploy-local workflow runs it after each rebuild on the Mac.
 */
import { chromium } from "playwright";
import { getAuth } from "firebase-admin/auth";
import { connect, resolveFamily } from "../../scripts/curriculum/firestore.mjs";

const APP = process.env.SMOKE_URL ?? "http://localhost:3000";
const headed = process.argv.includes("--headed");
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "localhost:9099";
const db = connect();
const familyId = await resolveFamily(db);
const code = (await db.doc(`families/${familyId}`).get()).data().join_code;
const chapters = await db.collection("curriculum_chapters").where("family_id", "==", familyId).where("grade_number", "==", 3).get();
const chapter = chapters.docs.find((d) => d.data().question_count > 0);
if (!chapter) throw new Error("no Grade 3 chapter with questions on this machine");

const user = `smoke-${Date.now()}`;
const name = `Smoke ${user.slice(-5)}`;
const step = (s) => console.error(`- ${s}`);
const browser = await chromium.launch({ channel: "chrome", headless: !headed });
const page = await browser.newPage();
page.setDefaultTimeout(30_000);
let ok = false;
try {
  step("sign up");
  await page.goto(APP);
  await page.getByRole("button", { name: /create an account/i }).first().click();
  await page.locator("#username").waitFor();
  await page.fill("#username", user);
  await page.fill("#password", "smoke-pass-123");
  await page.fill("#password-confirm", "smoke-pass-123");
  await page.locator("input[type=submit], button[type=submit]").first().click();

  step("join the family as a Grade 3 student");
  await page.getByText("I'm a student").click();
  await page.fill("#onb-name", name);
  await page.getByRole("button", { name: /Grade 3/ }).click();
  await page.fill("#onb-code", code);
  await page.getByRole("button", { name: "Start learning!" }).click();
  await page.waitForURL(/\/dashboard/);
  await page.getByText("Welcome to Fun Learning!").waitFor({ state: "detached" });

  step(`practise "${chapter.data().chapter}"`);
  await page.goto(`${APP}/dashboard/practice?chapter=${encodeURIComponent(chapter.id)}`);
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: "Submit answer" }).waitFor();
    const typed = page.getByPlaceholder("Type your answer");
    if (await typed.count()) await typed.fill("smoke");
    else await page.locator("main button:not([disabled])").filter({ hasNotText: /Submit answer|Back|←/ }).first().click();
    await page.getByRole("button", { name: "Submit answer" }).click();
    const next = page.getByRole("button", { name: /Next question|See my results/ });
    const last = /See my results/.test(await next.innerText());
    await next.click();
    if (last) break;
  }
  await page.getByText(/You got \d+ out of \d+/).waitFor();
  await page.getByText("Progress saved!").waitFor();

  step("find it in My history");
  await page.goto(`${APP}/dashboard/history`);
  await page.getByText(chapter.data().chapter, { exact: false }).first().waitFor();
  ok = true;
} catch (err) {
  await page.screenshot({ path: "/tmp/fun-learning-smoke.png" }).catch(() => {});
  console.error(`FAILED: ${err.message.split("\n")[0]} (screenshot /tmp/fun-learning-smoke.png)`);
} finally {
  await browser.close();
  step("clean up");
  const profiles = await db.collection("profiles").where("family_id", "==", familyId).where("name", "==", name).get();
  for (const p of profiles.docs) {
    for (const c of ["quiz_results", "chapter_progress", "subjects", "assessments", "study_materials"]) {
      const docs = await db.collection(c).where("profile_id", "==", p.id).get();
      for (const d of docs.docs) await d.ref.delete();
    }
    const owner = p.data().owner_user_id;
    await p.ref.delete();
    if (owner) await db.doc(`users/${owner}`).delete();
    if (owner) await getAuth().deleteUser(owner).catch(() => {});
  }
}
console.error(ok ? "Smoke test passed" : "Smoke test failed");
process.exit(ok ? 0 : 1);
