#!/usr/bin/env node
/**
 * Records the product tour (/demo?play=1) as a ~1-minute video for docs/demo/.
 * Uses Playwright with the installed Google Chrome; Playwright isn't a project
 * dependency, so install it just for this run (docs/demo.md):
 *
 *   npm i --no-save playwright && npx playwright install ffmpeg
 *   node scripts/demo/record-tour.mjs                       # http://localhost:3000, writes docs/demo/
 *   node scripts/demo/record-tour.mjs --url http://<host>:3000 --name fun-learning-tour-2027-01
 *
 * Writes <name>.webm and <name>.png (poster) into docs/demo/.
 */
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values: args } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    name: { type: "string", default: "fun-learning-tour" },
    dir: { type: "string", default: "docs/demo" },
  },
});

const SCENES = 9; // DEMO_SCENES.length in lib/demo.ts
const SCENE_MS = 7000; // SCENE_MS in components/demo/DemoTour.tsx

const tmp = join(args.dir, ".recording");
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  colorScheme: "light",
  recordVideo: { dir: tmp, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
await page.goto(`${args.url}/demo?play=1`, { waitUntil: "networkidle" });

await page.waitForTimeout(2500); // title
await page.locator('section[aria-label="Product tour"]').evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
await page.waitForTimeout(SCENES * SCENE_MS - 1500);
await page.screenshot({ path: join(args.dir, `${args.name}.png`) });

for (let i = 0; i < 14; i++) {
  await page.mouse.wheel(0, 260); // the phases
  await page.waitForTimeout(450);
}
await page.waitForTimeout(1500);
await page.locator("#feedback").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
await page.waitForTimeout(3500);

await context.close();
await browser.close();

const [file] = readdirSync(tmp).filter((f) => f.endsWith(".webm"));
if (!file) throw new Error("no video was written: run `npx playwright install ffmpeg` and try again");
renameSync(join(tmp, file), join(args.dir, `${args.name}.webm`));
rmSync(tmp, { recursive: true, force: true });
console.log(`wrote ${join(args.dir, `${args.name}.webm`)} and ${args.name}.png`);
