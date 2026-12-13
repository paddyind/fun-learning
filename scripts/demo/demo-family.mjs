#!/usr/bin/env node
/**
 * A demo family that anyone may sign in to: a parent (demo_parent) and a
 * Grade 3 kid (demo_kid), with three chapters of sample questions written for
 * the demo (scripts/demo/sample-grade3.json, no school-book content) and one
 * practice round so the parent's Family page has something to show.
 *
 *   npm i --no-save playwright                               # once
 *   npm run -s demo:family                                   # the Mac's dev stack (emulators)
 *   npm run -s demo:family -- --real --url https://…vercel.app   # the family's site (parent's OK)
 *
 * The accounts are made through the website itself (sign up, "I'm a parent",
 * "I'm a student" with the family code), so the demo uses the same path a new
 * parent would. Running it again keeps the accounts, re-imports the sample
 * questions and plays one more round. Its own family, so the rules keep it
 * apart from every other family.
 */
import { mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { getAuth } from "firebase-admin/auth";
import { connect } from "../curriculum/firestore.mjs";
import { loginEmail } from "../../lib/login.ts";

const { values: args } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    real: { type: "boolean", default: false },
    headed: { type: "boolean", default: false },
  },
});
const DEMO = { parent: "demo_parent", kid: "demo_kid", kidName: "Demo Kid", password: "demo12345" };

if (!args.real) process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "localhost:9099";
const db = connect({ real: args.real });
const auth = getAuth();
const step = (s) => console.error(`- ${s}`);
const exists = (name) => auth.getUserByEmail(loginEmail(name)).then(() => true, () => false);

const browser = await chromium.launch({ channel: "chrome", headless: !args.headed });
const page = await browser.newPage();
page.setDefaultTimeout(30_000);

async function signIn(name) {
  await page.context().clearCookies();
  await page.goto(args.url);
  await page.locator("#username").waitFor();
  await page.fill("#username", name);
  await page.fill("#password", DEMO.password);
  await page.locator("button[type=submit]").first().click();
  await page.waitForURL(/\/dashboard/);
}

async function signUp(name) {
  await page.context().clearCookies();
  await page.goto(args.url);
  await page.getByRole("button", { name: /create an account/i }).first().click();
  await page.locator("#password-confirm").waitFor();
  await page.fill("#username", name);
  await page.fill("#password", DEMO.password);
  await page.fill("#password-confirm", DEMO.password);
  await page.locator("button[type=submit]").first().click();
}

try {
  let code;
  if (await exists(DEMO.parent)) {
    step(`${DEMO.parent} exists`);
  } else {
    step(`sign up ${DEMO.parent} and create the family`);
    await signUp(DEMO.parent);
    await page.getByText("I'm a parent").click();
    await page.getByRole("button", { name: "Create my family" }).click();
    await page.getByText("Your family is ready").waitFor();
  }
  const parentUid = (await auth.getUserByEmail(loginEmail(DEMO.parent))).uid;
  const familyId = (await db.doc(`users/${parentUid}`).get()).data()?.family_id;
  if (!familyId) throw new Error(`${DEMO.parent} has no family`);
  code = (await db.doc(`families/${familyId}`).get()).data().join_code;

  if (await exists(DEMO.kid)) {
    step(`${DEMO.kid} exists`);
  } else {
    step(`sign up ${DEMO.kid} and join with the family code`);
    await signUp(DEMO.kid);
    await page.getByText("I'm a student").click();
    await page.fill("#onb-name", DEMO.kidName);
    await page.getByRole("button", { name: /Grade 3/ }).click();
    await page.fill("#onb-code", code);
    await page.getByRole("button", { name: "Start learning!" }).click();
    await page.waitForURL(/\/dashboard/);
  }

  step("import the sample questions");
  const pack = join(tmpdir(), `fun-learning-demo-pack-${process.pid}`);
  const grade = join(pack, "Grade 3");
  const banks = JSON.parse(readFileSync(new URL("./sample-grade3.json", import.meta.url), "utf8"));
  const index = [];
  for (const b of banks) {
    const stem = `${String(b.content_id - 900000).padStart(2, "0")} - ${b.chapter}`;
    mkdirSync(join(grade, "_bank", b.subject), { recursive: true });
    writeFileSync(join(grade, "_bank", b.subject, `${stem}.json`), JSON.stringify(b, null, 2));
    index.push({ grade: "Grade 3", subject: b.subject, title: b.title, chapter: b.chapter, contentId: b.content_id, file: `${b.subject}/${stem}.pdf` });
  }
  writeFileSync(join(grade, "index.json"), JSON.stringify(index, null, 2));
  const imp = spawnSync(
    process.execPath,
    ["scripts/curriculum/import-bank.mjs", "--grade", "Grade 3", "--family-code", code, "--source", "demo", ...(args.real ? ["--real"] : [])],
    { stdio: "inherit", env: { ...process.env, CURRICULUM_DIR: pack } },
  );
  rmSync(pack, { recursive: true, force: true });
  if (imp.status !== 0) throw new Error("sample import failed");

  step(`one practice round as ${DEMO.kid}`);
  await signIn(DEMO.kid);
  await page.goto(`${args.url}/dashboard/practice?chapter=${encodeURIComponent(`${familyId}__900001`)}`);
  for (let i = 0; i < 12; i++) {
    await page.getByRole("button", { name: "Submit answer" }).waitFor();
    const typed = page.getByPlaceholder("Type your answer");
    if (await typed.count()) await typed.fill("183");
    else await page.locator("main button:not([disabled])").filter({ hasNotText: /Submit answer|Back|←/ }).first().click();
    await page.getByRole("button", { name: "Submit answer" }).click();
    const next = page.getByRole("button", { name: /Next question|See my results/ });
    const last = /See my results/.test(await next.innerText());
    await next.click();
    if (last) break;
  }
  await page.getByText("Progress saved!").waitFor();
  console.error(`\nDemo family ready at ${args.url}: ${DEMO.parent} / ${DEMO.password} (parent), ${DEMO.kid} / ${DEMO.password} (Grade 3). Family code ${code}.`);
} catch (err) {
  await page.screenshot({ path: join(tmpdir(), "fun-learning-demo.png") }).catch(() => {});
  console.error(`FAILED: ${err.message.split("\n")[0]} (screenshot ${join(tmpdir(), "fun-learning-demo.png")})`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
