# Roadmap

Where Fun Learning goes from the current MVP. `CHANGELOG.md` records what is done; this file records what comes next and in what order. When an item ships, move it to the changelog and tick it off here.

_Last reviewed: 2026-12-13 (Release 1.5: V1–V3 done, family live on Vercel; **paused**, see "Resume here")._

## Resume here (paused 2026-12-13)

**State when paused**

- **Family site live:** https://fun-learning-khaki.vercel.app (Vercel Hobby, no card; real Firestore `fun-learning-dev`; `AI_PROVIDER=none`). A push to `main` deploys it straight away; CI runs alongside but doesn't gate it yet (V7).
- **Accounts (real data):** parent `padmanaban`, kids `harsha` (Grade 3) and `tanishka` (Grade 6), all with their earlier progress. Check with `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false npm run -s accounts -- --real` (read-only).
- **Demo family** for anyone to try: `demo_parent` / `demo12345` and `demo_kid` / `demo12345` (Grade 3, three sample chapters written for the demo, no school content; its own family, so it can't see ours). Rebuild or refresh with `npm run -s demo:family` (Mac emulator) or `-- --real --url <site>`.
- **Android:** an APK built by **Mobile build (manual)** with the Vercel address (run 2026-12-13); install from the run's artifact (`docs/mobile.md`). It's a window onto the website, so web updates reach it without a rebuild.
- **Windows laptop:** still the older Keycloak version on the same real data, for Grade 3 exam prep. Don't rebuild it until V5 (`AGENTS.md`).
- **Mac:** dev only, emulators, its own test accounts (`/help` lists them). Never pointed at real data except the `--real` scripts, run with the parent's OK.
- **Kept local, not pushed:** identity-platform `6378cc8` (fun-learning realm removed) and cm-infra `3e3fb40` (stack.conf without Keycloak). Push them at V5.

**Next, in order:** V4 (install the APK and home-screen icons, device-switch test) → V5 (laptop moves over, after the exam) → V7 (CI gates Vercel, weekly backup) → V6 → V10 (Cloud Run for the parent only) → V8 → V9. Release 3 (other parents, product) only after V10 and Phase O.

**How changes reach the kids (today and after V7)**

1. Build and test on the Mac (Docker, emulators, test accounts; `npm test`, `npm run -s test:smoke`). Logins there are separate from the real ones on purpose: testing never touches the kids' data.
2. Commit on `main`; push when ready.
3. Today: Vercel deploys the push at once while GitHub CI checks it. After V7: Vercel deploys only after CI passes (GitHub Actions runs `vercel deploy --prod` with a token, and Vercel's own auto-deploy is switched off), so a broken push never reaches the kids.

**Not available, and why:** offline use. The website and the Android app both need the internet (the app runs on Vercel; data is in Firestore). Offline practice would need a service worker and Firestore's offline cache; that's Phase E, after Release 2.


## Goal for the next few months

The two kids use the app for real schoolwork, from a phone or a laptop browser. They sign up themselves, and their progress persists from one session to the next. Every grade's curriculum is already loaded, so they can practise any chapter without uploading anything. Uploads, typed topics and photos are only for going deeper on a topic. Before they move up a grade (around March 2027), the next grade's content is ready and their history carries over.

## Releases

Phases group the work; releases are what the family (and later others) get. MVP is Release 1.

| Release | What it means | Phases and items | Status |
|---|---|---|---|
| **Release 0: pilot on the Mac** | Both kids practise their own school books, add tests, take opt-in timed mocks and look back at every attempt, on the Mac | B; P (P1–P7, P9a–d); C4 in part; tour, architecture, health checks | **Done 2026-12-06** |
| **Release 1: MVP at home** | The app runs on the home computer for every device on the Wi-Fi, with real data, books moved by hand and parent tools | A2c, A3b, A5, A6, A7; P8a; M1 prep | **Done 2026-12-12** on the Windows laptop (real Firestore); M1, M3 and scheduled backups moved to Release 1.5 |
| **Release 1.5: family cloud** | Open a link or the Android app anywhere, progress kept, $0 (Vercel free plan, Firebase free plan, no card); one sign-in everywhere; a showcase for other parents. Family only | V1–V9 below | **Paused 2026-12-13** with V1–V3 done (family on Vercel); V4 next. See "Resume here" |
| **Release 2: learning beyond the book, next school year** | Spaced review, retry only wrong answers, portions from a photo, deep dives; move up a grade before about March 2027; grades and subjects set up by a parent | C (C1–C3, C4 rest, C5–C7); P9e; D (D1–D4); P3b; P8b; B5 | Planned |
| **Release 3: other families** | Hosted, secure and observable; own books and own AI; billing; store apps | O; F; M2, M4 | Planned, gated |
| Later | Play together | E | Unscheduled |

### Release 1.5: family cloud (decided 2026-12-13: Vercel, no card; Firebase sign-in everywhere)

**Goal:** open a link (or the Android app) on any device with internet, keep every bit of progress, and nothing to run at home. Zero cost: Vercel's free Hobby plan (personal, non-commercial; no card) and Firebase's free Spark plan (Firestore and sign-in). Simple to understand: one sign-in system, one address, one database. It doubles as the showcase for other parents.

**The key point:** the family's data already lives in Firestore. The move only changes **where the app runs** and **how people sign in**; existing accounts keep their user ids, so all history carries over untouched.

| # | Step | Who | Time | Status / done when |
|---|---|---|---|---|
| V1 | **Firebase sign-in everywhere:** username + password (parents may use an email), session cookie, Keycloak and NextAuth removed; parents set kids' usernames and passwords on the Family page; `npm run -s accounts` gives old accounts a login with the same id. identity-platform keeps only other apps' realms. | Claude | – | ✅ 2026-12-13, tested on the Mac: sign-up, sign-in, wrong password, parent resets a kid's password, old history visible, sign-out, smoke test. |
| V2 | **Vercel live:** Email/Password on in Firebase; Vercel account with GitHub (Hobby, no card); import `fun-learning`, paste the settings file, Deploy. | Parent 10 min | – | ✅ 2026-12-13: https://fun-learning-khaki.vercel.app (fixes: Node 22, jose 5 for the CommonJS `jwks-rsa`). |
| V3 | **Accounts:** the parent's login with their old id (one command with the real key, run with the parent's OK); then the parent sets Harsha's and Tanishka's usernames and passwords on the Family page. | Claude + parent 5 min | – | ✅ 2026-12-13: `padmanaban`, `harsha`, `tanishka`; the stray `home_parent` sign-up removed. Demo family added (`npm run -s demo:family`). |
| V4 | **Devices:** the tablet and phones open the link → **Add to Home screen**. The Android app opens the same address (built once with it); web updates reach it at once, and the APK is rebuilt automatically only when the app shell changes. | Parent 15 min, Claude | ~½ day | APK built 2026-12-13 with the Vercel address (manual run). Done when a round on the tablet shows on the laptop browser, and the workflow runs by itself when `android/` or `capacitor.config.ts` change. |
| V5 | **The laptop moves over** (after the Grade 3 exam): stop hosting, or pull and rebuild with Firebase settings. Until then it keeps the older Keycloak version on the same data (`AGENTS.md`). Its fun-learning realm is deleted afterwards. | Parent 10 min | – | Nothing family-facing runs on the laptop; Antigravity edits and pushes. |
| V6 | **Books in the browser:** Family → Books → **Add question folder** (Chrome's folder picker, no zip) imports a dated folder into Firestore, so no books folder or home computer is needed. | Claude | ~½ day | A new Grade 6 folder imported from the parent's browser shows in practice. |
| V7 | **Safe updates and backups:** Vercel builds every push; CI (lint, types, unit tests) must pass before production: Vercel's auto-deploy off (`git.deploymentEnabled` in `vercel.json`) and a GitHub Actions job runs `vercel deploy --prod` after CI, with a `VERCEL_TOKEN` secret (free, one token for the parent to create); the smoke test runs against the new address with the demo family; a weekly Firestore backup (`cm backup` on the Mac, kept on the parent's disk). | Claude | ~½ day | A bad push never reaches the kids; a restore drill works. |
| V8 | **AI, free and safe:** practice stays AI-free. Options for "explain more": Ollama on a home computer, Chrome's built-in AI where available, Gemini's free tier only if its terms allow apps used by under-18s (to check), and the family's own key (capped) as premium. | Claude researches, parent decides | – | A written choice in "Decisions". |
| V10 | **Cloud Run for the parent only** (before any other parent or product use): a card on a Google Cloud billing account with a $1 budget alert, the same image on Cloud Run in Mumbai (max 1 instance, scale to zero), Firebase sign-in unchanged, a second address next to Vercel; then decide which one the family keeps. Expected cost $0 within the free tier. | Parent 20 min (card, budget), Claude | ~½ day | The family's site runs on Cloud Run for a week with the bill at $0; a written choice in "Decisions". |
| V9 | **Showcase:** user guide and Help for the cloud, the tour and its video re-recorded, architecture diagram, a short "how it works" for other parents. | Claude | ~½ day | A link to share. |

**Costs:** $0. Vercel Hobby (no card) and Firebase Spark (Firestore free quotas: 50,000 reads and 20,000 writes a day, 1 GB; sign-in free) cover one family many times over. Nothing can bill without a card. If a limit is ever reached, the app slows or pauses rather than charging.

**For other families later (Release 3):** Vercel Hobby doesn't allow commercial use. The paid path is **Cloud Run** with a card on file (expected $0 at small scale, capped at one instance, budget alert), the same container image; or Vercel Pro. Planned then: keyless deploys from GitHub, revisions that get traffic only after the smoke test, Firestore daily backups. Details kept from the 2026-12-12 plan in `docs/ci-cd.md`.

### Release 1: what happened (closed 2026-12-12)

Built on the Mac: Books (P8a), Firebase (A2c), safety net (A5), backups (A6), progress move (A7), Android prep (M1 prep). Brought up on the Windows laptop with real Firestore (A3b): accounts, Import, progress moved and handed to the kids' own logins (Family → Rename, Remove, **Give to login**; `npm run -s family:check -- --real` shows who opens which profile). Android (M1) and the device-switch test (M3) move to V4; scheduled backups to V7. The laptop checklist is `docs/laptop-move.md`.

### Release 1 plan (agreed 2026-12-07)

**Done when** both kids open the app on the laptop, an Android phone and a tablet on the home Wi-Fi, sign in once on each, find **their Mac progress already there** (XP, streaks, rounds, tests, history), and a round finished on one device shows on the others after the containers restart. Backups run, the books come from Google Drive, and CI catches a broken sign-up or quiz before it reaches the laptop.

Work runs in two tracks. Track 1 is code that Claude builds and checks on the Mac first; Track 2 needs a parent at a console or a device. Order matters only where noted.

| # | Item | Track | Depends on | What "done" looks like |
|---|---|---|---|---|
| 1 | **A5. Safety net** ✅ | Claude | – | Playwright smoke in `ci.yml` (sign up → join family → practise a chapter → finish → appears in My history), unit tests for `lib/ollama.ts` normalising and the route ownership checks (`canAccessProfile`). Runs on every push. |
| 2 | **A6. Firestore backup on Spark** ✅ | Claude | – | `npm run backup:firestore` dumps every collection to dated JSON with the Admin SDK (`--real` on the home host, the emulator otherwise), and `restore:firestore` loads it into an empty project. `cm backup fun-learning` runs it through a new `cmd` backup kind in cm-infra, so the dump lands in the same encrypted bundle as Keycloak. Round trip tested on the emulator. |
| 3 | **A7. Carry the Mac progress over** (new; tool ✅, the move itself waits for item 7) | Claude, then parent | 2; on the laptop also 7 | `npm run progress:move` exports the family's profile fields (XP, streak, grade), `quiz_results`, `chapter_progress` and `assessments` from the Mac, and imports them on the laptop onto the profiles the kids create there, matched by kid username (the laptop's Keycloak issues new ids, so ids are remapped, never copied). Dry run first; refuses to run twice. |
| 4 | **M1 prep** ✅ | Claude | – | `server.allowNavigation` includes the Keycloak host (`CAPACITOR_KEYCLOAK_HOST`), a fixed debug keystore in a repo secret so a newer APK installs over the old one, and the **Mobile build (manual)** run written up step by step in `docs/mobile.md`. |
| 5 | **A2c. Real Firestore** ✅ 2026-12-12 | Parent (Claude guides) | – | Authentication initialised in the Firebase console, rules and indexes deployed (`firebase login` in the parent's own terminal), service-account values in the laptop's `.env.local`. About 20 minutes. |
| 6 | **P8a. Books** (settled 2026-12-12) | Claude builds; parent moves folders | – | Dated question folders from `books:export` go Mac → family's Drive (browser) → laptop books folder; Family → Books → Import; kids' pages kept with timestamps; history on the page. |
| 7 | **A3b. Bring up the laptop** | Parent at the laptop, Claude in WSL | 1–6 | `docs/home-host.md` end to end: reserved IP, firewall rule, env, `cm up fun-learning`, register script, Grade 3 and Grade 6 banks imported from Drive with `--real`, parent and both kids signed up and linked, A7 import, first `cm backup`. One evening. |
| 8 | **M1. Android app** | Parent | 4, 7 | APK from the manual workflow installed on a phone and a tablet; Keycloak sign-in works inside the app. |
| 9 | **M3. Device-switch test** | Kids | 8 | Each kid finishes a round on one device and sees it on the other two. Their verdict goes into "Feedback to discuss". |

**Then:** the tour and video get a Release 1 edition, the architecture diagram moves A2c, A6 and M1 to live, and the Mac goes back to being only the dev machine (its emulator data stays as a test copy).

**Risks to watch:** the laptop's Keycloak holds the kids' logins and isn't in Firestore, so `cm backup` must run before any laptop rebuild (item 7 starts that habit). Spark's free limit (50k reads a day) is far above two kids' use, but a backup reads everything, so run it daily, not hourly. Plain `http` on the LAN means no offline mode (Phases E and O).

## Where things stand (2026-12-12, before Vercel; current state is "Resume here")

- **Live:** the Windows laptop serves the family on home Wi-Fi with real Firestore. Harsha (Grade 3) and Tanishka (Grade 6) practise on their own logins with their earlier progress; the parent follows them on the Family page (rename, remove, give a profile to a login).
- **Built (Releases 0 and 1):** kids' own accounts linked by family code; practice from their own school books at three adaptive levels; tests from portions with readiness, opt-in timed mocks with fresh questions per retry, and a full history; Books (dated question folders, Import, kids' pages kept with timestamps); backups (`cm backup`), progress move, health checks, a public tour with feedback, the original upload/OCR and AI quizzes.
- **Content:** Grade 3 has 1,950 questions across 65 chapters in 6 subjects; Grade 6 has 1,260 across 42 chapters in 7 subjects. Books with no text yet (Art, SEL, AI Literacy, Grade 6 Chemistry, Computing, French) wait on the school.
- **Delivery today:** CI on GitHub (lint, types, build, Docker image) on every push; the Mac redeploys itself on push to main (self-hosted runner) and runs the smoke test; once Vercel is connected (V2), every push to main also deploys the family's site. The Android build is manual until the app has its fixed Vercel address (V4).
- **Limits until V2–V3:** home Wi-Fi only, the laptop must be on, backups are manual; AI features need the Mac's Ollama.

## Architecture at a glance

Full high-level design with the diagram, deployment tiers, security, data residency, availability, observability, operations and cost: `docs/solution-architecture.md`. Low-level design: `docs/architecture.md`.

- **App:** one Next.js app (pages, API routes, the public tour): on Vercel for the family, in Docker on the Mac for development. Sign-in is Firebase Authentication; Ollama (`llm-platform`) is optional, on a home computer.
- **Data:** Firestore holds accounts, families, profiles, progress, tests, the imported chapters and question banks, and demo feedback. The Mac uses the emulator; the home host uses real Firestore (`fun-learning-dev`, free Spark plan).
- **Book content:** stays outside git in the parent's content pack (`CURRICULUM_DIR`, today `~/Documents/Lighthouse Curriculum` on the Mac). Banks are written there, checked, then imported into Firestore per family.
- **Clients:** any browser with internet, installable to the home screen; the Android app wraps the same address (V4); iPhone later.
- **Observability:** pluggable. `/api/health` plus an optional compose overlay that joins the shared `observability-platform` (logs, probe); metrics, traces and alerts in Phase O.
- **Growth path:** one image, four tiers (family home → hosted → regional → dedicated for schools); see `solution-architecture.md` §7.

## How a phase ends

Every phase finishes with the same three steps, so progress stays visible and feedback steers the next phase:

1. **Update the tour:** `lib/demo.ts` (phases, scenes, "You asked, we planned"), bump `DEMO_EDITION`, and re-record the video in `docs/demo/` (`docs/demo.md`).
2. **Show it and collect feedback:** open `/demo` on the home host for parents, teachers and the kids; the form stores votes on planned items and comments.
3. **Triage:** `npm run -s feedback:list` (add `-- --real` on the home host) gives a summary. Copy the points (never names or contacts) into "Feedback to discuss" below, decide include / not now / no for each, and move accepted ones into a phase.

## Decisions (2026-11-29)

| Question | Decision | Consequence |
|---|---|---|
| Where data lives | **Real Firestore** in `fun-learning-dev`, on the free Spark plan | Data doesn't depend on any laptop. Photos aren't stored (they go straight to OCR), so Cloud Storage and the Blaze plan aren't needed. The emulator stays for development only. |
| How kids sign up | **Username and password, plus a family code** from the parent | No email needed. Each kid owns their profile, and the parent sees their progress. |
| Mobile | **Installable web app first** (Add to Home Screen) | No app stores or signing. Native Capacitor builds come later. |
| Where it runs | **Home host: the Windows laptop**, reached over home Wi-Fi (`http://<home-host>:3000`) | Phones need one stable URL, and Keycloak accounts live in that host's Postgres. No Tailscale for now, so it's home-only and has no offline mode (that needs HTTPS). |
| Where development happens | **The Mac**, with the local emulator | Changes are pushed and pulled on the home host. Dev never touches real data. |
| Curriculum source (2026-12-05) | **The student's own school books**, turned into a content pack on the parent's machine (`docs/curriculum-sources.md`) | The generic list in `lib/curriculum.ts` becomes a fallback. Book data, portal sessions and adapter tools stay out of git. |
| Who writes questions (2026-12-05) | **Gemini builds a leveled bank per chapter, once**; quizzes are served from the bank | Questions match the book's level and are checked by a second pass. No AI wait during a quiz. |
| Where the Grade 3 kid practises before the test | **The Mac, for now** | A2c/A3b (home host) are no longer blocking. |
| Who writes the family's banks (2026-12-06) | **Claude in Claude Code**, under the parent's own subscription | Done for all of Grade 3. Only for this family; other families need Phase F. |
| Where book content lives (2026-12-06, revised 2026-12-12) | **A local books folder on each computer**; question folders move by hand through the family's private Google Drive (P8a) | No cloud account or setup in the app (Drive for desktop, rclone and in-app OAuth were tried and dropped as too much for a parent). Automatic is P8b, later. |
| Releases (2026-12-06) | **Release 0 closed; Release 1 is the MVP** (see "Releases" above) | The tour and its video are refreshed per release or phase end, not per commit (`docs/demo.md`). |
| Showing progress to others (2026-12-06) | **A public product tour in the app (`/demo`)** with sample data, a recorded video in `docs/demo/`, and a feedback form | Every phase ends with an updated tour and a feedback triage. Feedback may hold names/contacts, so it stays in Firestore, never in git. |
| Phone apps (2026-12-06) | **Android first, after the home host is up** (Phase M). **iPhone later**, once there's an Apple Developer account | The Android APK installs directly (sideload) and loads the home host over the LAN, so it needs A3b first. Until then, Add to Home Screen works on both. |
| Timed tests (2026-12-06, from the first try-out) | **Timed mock tests, opt-in** (P7, done) | Off by default; the student or a parent adds one to a test. Practice stays the main way to prepare. Graded in the browser for family use; a server-graded version comes with hosting (Phase O). |
| Architecture baseline (2026-12-06) | **One image, four deployment tiers; pluggable identity, AI, observability and content source** (`docs/solution-architecture.md`) | Growing to other families, regions and schools is configuration and operations work (Phase O, F), not a rewrite. Data residency is decided per regional stack. |
| Observability (2026-12-06) | **Open standards, optional overlay** (`docker-compose.obs.yml`, OpenTelemetry later) | Uses the shared `observability-platform` on a host when it runs; a customer can point it at their own tools or leave it out. |
| Hosting (2026-12-12, revised 2026-12-13) | **Vercel's free plan, no card**, for the family; Cloud Run (card on file) kept as the paid option for other families | Zero cost and nothing at home; Vercel Hobby is personal and non-commercial only, so productizing moves to Cloud Run or Vercel Pro. |
| Sign-in (2026-12-12, revised 2026-12-13) | **Firebase Authentication everywhere, same user ids as before**; Keycloak and NextAuth retired from fun-learning (identity-platform keeps other apps' realms) | One identity system and no bridge, no server or database of ours for sign-in, no data migration. Parents recover kids' passwords on the Family page. |
| Phone app updates (2026-12-12) | **The app opens the live site**; the APK is rebuilt automatically only when its shell changes | Web and app update together on every deploy; the kids reinstall rarely. Store builds stay M4. |
| Fixing kids' accounts (2026-12-12) | **Parent tools on the Family page** (rename, remove with the name typed back, give a profile to a login) | Mistakes at sign-up are fixed without scripts; `family:check` is the read-only diagnosis. |

## Phase A: Family-ready foundation (about 1 weekend)

Nothing here is visible to the kids, but every later phase depends on it.

- [x] **A1. Keep the repo intact across machines.** All work pushed to `origin/main`. Machine-specific values live only in each machine's `.env.local` / identity-platform `.env`, moved via `cm secrets`. `cm backup` now includes `emulator-data/`.
- [x] **A2a. No Cloud Storage.** Photos go to `/api/ocr` as multipart and only the text is kept. `storage.rules` and the Storage emulator are removed.
- [x] **A2b. Dev data persists.** The emulator imports `emulator-data/export` on start and exports on stop (verified across a restart).
- [ ] **A2c. Real Firestore on the home host.** Initialise Authentication in the console, deploy rules and indexes, and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` on the laptop (`docs/home-host.md` steps 1 and 4). _Needs you: Firebase login._
- [x] **A3a. LAN-ready configuration.** identity-platform's `KC_PUBLIC_URL` and `scripts/register-home-host.sh` (registers redirect, origin and logout URIs). Step-by-step guide in `docs/home-host.md`.
- [ ] **A3b. Bring up the Windows laptop** following `docs/home-host.md` (reserved IP, firewall rule, env values, `cm up`, register script, phone check). _Needs you: on the laptop._
- [x] **A4. Demo login removed.** The landing page has "Sign in" and "Create an account" (Keycloak's registration form).
- [x] **A5. A minimal safety net** _(2026-12-07)_: `npm run test:smoke` (Playwright: a new kid signs up, joins the family, finishes a Grade 3 round and finds it in My history, then everything it created is removed) runs after every Mac deploy (`deploy-local.yml`), because it needs Keycloak and the emulator; hosted CI runs the unit tests (33, now including the AI-answer clean-up in `lib/quizNormalize.ts` and `canAccessProfile`). Smoke in hosted CI is Phase O.
- [x] **A6. Firestore backup on Spark** _(2026-12-07)_: `npm run backup:firestore` / `restore:firestore` (restore only into an empty database), and `cm backup` includes it through cm-infra's new `cmd` backup kind. Round trip tested on a scratch emulator database. Scheduling it is Phase O; run `cm backup` weekly by hand until then.
- [ ] **A7. Carry the Mac progress over** (added 2026-12-07; `npm run progress:move` built and tested on a pretend laptop: ids, chapters, tests and subjects remap, and a second run is refused. Runs for real on the laptop evening): move the kids' Mac pilot progress (XP, streaks, rounds, tests, history) onto their new laptop accounts, so Release 1 doesn't start from zero. Ids are remapped by kid username, because the laptop's Keycloak issues new ones.

**Done when** a phone on the home Wi-Fi opens the app on the laptop, signs in, and finds its history (including the Mac pilot's, A7) after every container restarts, and the Mac can keep developing with `git pull` / `git push`.

## Phase B: Kids' own accounts (about 1 weekend)

- [x] **B1. Realm changes:** username sign-up with email and last name optional, no email verification, password policy `length(8) and notUsername`, brute-force protection (already on). In `identity-platform/realms/fun-learning-realm.json` for new realms, and `scripts/configure-keycloak-realm.sh` for existing ones. _Changed from the plan:_ roles live in Firestore (`users.role`), not as Keycloak realm roles, because they only gate UI.
- [x] **B2. First-login onboarding:** "I'm a student" (name, grade, optional family code) or "I'm a parent" (creates the family and shows the code). A kid who skipped the code links later on the Family page.
- [x] **B3. Data model and rules:** `owner_user_id` + `member_user_ids[]` on profiles (one array instead of a separate guardian list, so one rule and one query cover both), plus `users`, `families` and `family_codes`, all server-written. Legacy parent-owned profiles are migrated automatically on first load. Verified with 21 rule checks and the API error paths.
- [x] **B4. Parent view:** `/dashboard/family` shows the code (copy and regenerate) and, per kid, XP, streak, quizzes in the last 7 and 30 days, average score, weak topics and recent quizzes.
- [ ] **B5. Later:** a second guardian joining a family, leaving or switching families, and removing a linked kid.

**Done when** each kid registers from their own device without help, and the parent account sees both kids' progress. _Built and tested on the Mac; the real-device check waits for the home host (A3b)._

## Phase P: Assessment prep (now, Grade 3 first)

Pulled ahead of Phase C on 2026-12-05 for an upcoming Grade 3 school assessment. It takes the core of C1–C4, built on the student's own books instead of the generic list. Grade 6 follows the same steps once Grade 3 works.

- [x] **P1. Content pack from the school's books.** The personal `lighthouse-curriculum` Claude skill (not in git) downloads the flipbooks and extracts page text into `~/Documents/Lighthouse Curriculum/<Grade N>/`. Contract in `docs/curriculum-sources.md`.
- [x] **P2a. Bank builder.** `scripts/curriculum/build-bank.mjs`: per chapter, Gemini writes the skills and 10 questions each at Warm-up, Core and Challenge, with page references. Structural checks plus a blind checking pass. Output stays in the content pack.
- [x] **P2b. Write the Grade 3 banks.** _Done 2026-12-06: all 65 chapters with text (Maths 17, Science 17, English 7, Hindi 13, Technology 8, Global Perspectives 3), 30 questions each, checked and imported on the Mac. Hindi and Technology are now default subjects. Still to do: a parent spot-check (`reviewed: true`), and the home host import (A3b, then `docs/home-host.md`)._ For the family's own use, Claude writes them in Claude Code (no API key), in the same file format, and the builder's `--check` mode validates them. A starter set first so practice can begin; the assessment chapters as soon as the portions are known. The Gemini path stays available.
- [x] **P3a. Import banks into the app.** `scripts/curriculum/import-bank.mjs` stores one document per book chapter per family (`curriculum_chapters`, keyed by family and the book's content id, with the text fingerprint), readable only by that family. A "School books" page lists the student's real chapters by subject.
- [ ] **P3b. AI gateway seam.** Every AI call (quiz, flashcards, OCR) goes through one server entry point that picks provider and model per task and logs usage (family, profile, task, provider, model, tokens) to `ai_usage`. Only your family uses it today; it's the foundation for Phase F.
- [x] **P4. Adaptive practice.** _Shipped 2026-12-05 (`/dashboard/practice`, `lib/adaptive.ts` with 10 unit tests). Skill-level stats are stored but only shown as "Read these again" at the end of a round; a per-skill view for parents is still to do._ About 10 questions per session, starting at the chapter's current level. 2 right in a row moves up, 2 wrong moves down and shows the explanation and the page to re-read. Every answer is stored (the core of C4), and mastery is shown per chapter and per skill. The level logic is a pure function with unit tests.
- [x] **P5. Assessments.** _Shipped 2026-12-05 (`/dashboard/assessments`): portions entered in the app, countdown, readiness, mixed test practice; `npm run tests:pending` hands missing chapters to the question-bank workflow. Not yet: leaning practice towards weak skills (it mixes evenly) and page ranges as structured data (they're free-text notes)._ A parent or kid creates one: name, subject, date, and chapters (with optional page ranges) from the portions sheet. The dashboard shows a countdown and a readiness bar per chapter, and "Practise for this test" mixes those chapters, leaning towards weak skills. Any chapter can also be practised on its own.
- [x] **P6. Grade 6:** run the skill for the Grade 6 student, build banks, and check the levels against their books. _Done 2026-12-06: books downloaded for every subject except Marathi and Orion (the family's choice); all 42 chapters with text have banks, 30 questions each (Maths 15, English 9, Geography 6, Global Perspectives 4, Physics 3, Biology 3, History 2), checked and imported on the Mac. Physics, Biology, History and Geography are now default subjects; Chemistry, Computing and French are ready for when the school uploads their books. Not yet: Chemistry, Computing and French have no books on the portal; SEL and AI Literacy have no text; History 01, 02, 05, English 01 and Maths 08 have no pages yet; Geography 02 has one page only. Still to do: a parent spot-check and the home host import (`docs/home-host.md`)._
- [x] **P7. Timed mock tests** (asked for after the first try-out, 2026-12-06). _Shipped 2026-12-06 as **opt-in**: practice stays the default, and a test only gets a mock when the student or a parent adds one on My tests (number of questions 10–30, time limit). `lib/mock.ts` (7 unit tests) picks about 30% Warm-up, 40% Core and 30% Challenge spread over the chapters, easiest first; `/dashboard/mock` has a visible timer, a question map, no hints, answers that can be changed, and hands itself in at zero; it resumes after a reload on the same device. The end screen gives the score, time used, per-chapter results and every wrong answer with its explanation and page. Stored as `assessments.mock` (settings) and a `quiz_results` entry with `mode: "mock"`, so the Family page shows it; no new collections or rules. Changed from the plan: a student can add a mock too (the family's choice), and a mock doesn't move chapter levels (practice owns those). Not yet: open/close times and a dashboard notice when one opens; a server-graded version that never sends answers to the browser (with hosting, Phase O)._
- [ ] **P8. Content packs between computers** (asked for 2026-12-06). The app reads a local folder (`CURRICULUM_DIR`, `docs/curriculum-sources.md`); P8a moves questions by hand through the family's Drive, P8b would automate it.
  - **P8a. Books: move questions by hand, import with one click (Release 1; decided 2026-12-12).** Tried and dropped the same day, because each asked too much of a parent: Google Drive for desktop on the work Mac; rclone (its shared Google sign-in was rate limited); an in-app "Connect Google Drive" (needs a Google Cloud project and consent screen, which alarms a non-technical parent). The family's choice: **no cloud account or setup in the app.**
    - **How:** on the Mac, `npm run books:export` (the question-bank skill runs it) makes a dated folder per grade, `Grade 3 – 2026-12-12 093000` (chapter list + question banks, ~1 MB, no PDFs). The parent uploads it to the family's private Google Drive in the browser, downloads it on the home computer into its books folder, and clicks **Import** on Family → **Books**. Kids do nothing.
    - **Traceable:** dated names never overwrite; the newest per grade wins; an older one can be re-imported. Every export and import is logged in `<books folder>/_app/` and shown on the page.
    - **Kids' pages:** kept on the home computer as `Kids pages/<kid>/<date time> - <subject> - <title>` with the photo; uploaded to Drive by hand when wanted on the Mac.
    - **Parent page Family → Books:** grades and subjects with how many chapters have questions, which grades have new questions, **Import** / Import all again, the books folder's location, kids' pages, history.
    - **Skills:** `fun-learning-question-bank` runs `books:export` after importing and tells the parent which folder to upload; `lighthouse-curriculum` writes to `CURRICULUM_DIR`. Personal use only; the family's own private Drive is the only external place.
  - **P8b. Automatic, later and only if wanted (was "In the app, for any family"):** a parent connects Google Drive on the Family page with Google sign-in (OAuth consent; no passwords shared with the app), and picks the content-pack folder. A server route (`/api/curriculum/sync`) reads `index.json` and `_bank/` from Drive, runs the same checks as `bank:check`, and imports into that family's chapters, like `bank:import`. "Check for new books" re-runs it. Disconnect revokes the token. Families who don't connect Drive keep the local folder.
  - **Scope and security:** prefer `drive.file` with the Google Picker (only what the parent picks), which avoids Google's restricted-scope security review; confirm in a spike that picking the folder grants its contents, else fall back to `drive.readonly` and plan for verification before public launch. Refresh tokens encrypted at rest per family (Secret Manager or KMS, Phase O), never sent to the browser. Only `index.json` and banks are read; PDFs and page text are never copied into the app. Rate-limited, logged, and per-family like other server routes.
  - **Lesson from 2026-12-12:** any automatic option must need no developer console from a family. Tried: Drive for desktop, rclone, an in-app OAuth client (the owner's Google Cloud registration). Revisit only with hosting (Phase O), where the app's owner registers once and families just click.

- [x] **P9. From the Grade 6 try-out (2026-12-06).** For both grades. _P9a–d shipped 2026-12-06._
  - [x] **P9a. History to review later.** `/dashboard/history` (header icon) lists every practice round and mock test, newest first, filterable by mock or practice and by test. Each opens question by question: the answer given, the right answer, the explanation and the page. Answers given are stored with each attempt (`quiz_results.answers[].given`) from now on; older rounds show right/wrong only.
  - [x] **P9b. Retries keep history and don't repeat.** Every attempt stays in the history, and a test card shows "N attempts: review them". A mock retry picks questions not used in earlier attempts of that test until they run out, and shuffles each question's options per attempt (`lib/mock.ts`, unit tested). Practice already avoids recently seen questions.
  - [x] **P9c. Several chapters from the portions.** In Add a test, paste the portions (school message or sheet text) and **Find the chapters** ticks every chapter it names, by title or number ("Ch 2", "Units 3-5"), and picks the subject (`lib/portions.ts`, 5 unit tests). Ticking by hand still works.
  - [x] **P9d. Flexible size.** The mock's start screen offers 10, 15, 20 or 30 questions (up to what the chapters have) with a suggested time, so it can match the real paper.
  - [ ] **P9e. Portions from a photo or PDF** (Release 2): read the sheet's text (through the AI gateway, P3b) and match chapters the same way; a parent can already ask Claude with a photo.

**Done when** the Grade 3 kid can open the upcoming test, practise its chapters at rising difficulty with questions from their own books, the parent can see readiness per chapter, and a timed mock test (opt-in, off by default) works end to end.

## Phase C: Curriculum-first learning (2–3 weekends)

This is the core of what the kids will use day to day. _Phase P now covers most of C1–C4 for students with a content pack. What's left here: C3's in-app PDF/photo upload as a second content-pack source for other schools, C5–C7, and the NCERT fallback._

- [ ] **C1. A data-driven grade catalog.** Turn `lib/curriculum.ts` into a catalog of board → grade → subject → chapter → subtopics, with stable IDs. Derive `Grade` and `DEFAULT_SUBJECTS` from it instead of a hardcoded union, so adding a grade means adding data, not changing code.
- [ ] **C2. Pre-extracted chapter content.** A one-off script (`scripts/build-curriculum-content.ts`) generates a short study summary, flashcards and a question bank of about 20 questions for every chapter. It stores them in a shared, read-only `curriculum_content` collection, marked `reviewed: false` until a parent spot-checks them. Kids open a chapter and can learn or quiz immediately, with no upload and no wait for the AI.
- [ ] **C3. Deep dive (optional).** From any chapter, a kid can go deeper in three ways: pick a subtopic, type a topic name, or upload a photo of a book page or worksheet. The result is a study material attached to that chapter, so it shows up next time. This reuses the existing `/api/ocr` and `/api/generate-*` routes, now scoped by chapter.
- [ ] **C4. History and redo.** _Mostly done in P9a–b and P4: every attempt is stored with each answer, the history page lists and opens them, retries get new questions, and chapter cards show New / Practising / Strong. Still to do: **retry only the wrong answers** of an attempt, and redoing the exact same quiz._ Store every attempt with the answer to each question, not just a score. A history page lists attempts by subject and chapter. Three ways to repeat: **redo the same quiz**, **retry only the wrong answers**, or **new questions on the same chapter**. Each chapter gets a mastery level (new → practising → strong) on its card.
- [ ] **C5. Weak-topic practice.** Bring missed questions back after 1, 3 and 7 days in a daily "Practice" card.
- [ ] **C6. Installable on phones.** Check the manifest and iOS home-screen meta tags so Add to Home Screen gives a proper full-screen app. (Offline review needs a service worker, which needs HTTPS, so it waits for the Phase E Tailscale item.) Write Add to Home Screen instructions on `/help` for iOS Safari and Android Chrome.
- [ ] **C7. Per-account daily limits** on the AI routes, to protect the home host's Ollama.

**Done when** a kid can pick any chapter and quiz right away, come back the next day and see their history, redo or retry a quiz, and deep-dive with a photo or a typed topic.

## Phase D: Moving up a grade (before about March 2027)

- [ ] **D1. Next grades' catalog and content:** Grade 4 CBSE (NCERT) and Cambridge Lower Secondary Stage 7, the step after Primary Stage 6. Run the C2 script for both.
- [ ] **D2. "Move up a grade"** on a profile. The old grade's history stays browsable, and the new grade's subjects are seeded. Parents can trigger it too.
- [ ] **D3. A routine for each year:** a short checklist in `docs/` for adding the next grade, so this becomes a data task.
- [ ] **D4. Grades and subjects from the content pack, set up by a parent** (asked for 2026-12-12). Today grades are a fixed list in code (`Grade` in `lib/db.ts` and ~13 places) and subjects per grade are `lib/subjects.ts` defaults. Make both data: a grade exists when its folder is in the content pack (Family → Books already lists grades and subjects per folder), and a parent turns subjects on or off per kid on Family → Books. Adding a grade then = download its books on the Mac (lighthouse-curriculum skill), `books:export`, move the folder, **Import**, and pick it on the profile (D2). Pairs with D2 and D3.

**Done when** both kids switch grades in one tap and their old progress is still there.

## Phase M: Phone apps (Android after the home host; iPhone later)

The kids switch between a phone, a tablet and a laptop with the same account and progress. That already works in the browser once the home host is up (progress lives in Firestore per account, not per device); native apps make it feel like an app and open straight into it. The Capacitor wrapper and a manual CI workflow exist (`docs/mobile.md`).

- [ ] **M1. Android, sideloaded.** _Prep done 2026-12-07: `allowNavigation` keeps the Keycloak sign-in inside the app, a fixed debug key (repo secret) lets new APKs install over old ones, and `docs/mobile.md` has the install steps._ Run **Mobile build (manual)** with `server_url=http://<home-host>:3000`, download the APK and install it (allow "install unknown apps"). The CI APK is signed with a throwaway debug key, so uninstall before installing a newer one; a fixed debug keystore in a repo secret would allow in-place updates. Check that Keycloak's sign-in page (port 3510) opens inside the app: Capacitor sends other hosts to the system browser unless they're in `server.allowNavigation`, so add the Keycloak host there if it does.
- [ ] **M2. iPhone/iPad (later: needs an Apple Developer account first).** Needs full Xcode on the Mac. Free route: sign with your own Apple ID and install from Xcode onto the device (the app expires after 7 days and is re-installed from Xcode). Paid route: Apple Developer Program ($99/yr) for TestFlight. Either way, allow the plain-HTTP LAN address (an App Transport Security exception) and check the Keycloak sign-in in the WebView. The CI job today builds only for the simulator.
- [ ] **M3. Device-switch test:** same kid account on the laptop browser, the phone app and the tablet; finish a round on one and see it on the others.
- [ ] **M4. Store-ready builds (later, with F7):** release keystore and Apple signing in CI secrets, HTTPS URL (Phase E's Tailscale or F8's cloud host), Play Console / App Store listings with children's-privacy declarations.

**Done when** the Grade 3 kid installs the Android app on a phone and a tablet, signs in once on each, and sees the same progress everywhere at home (M1 + M3). M2 and M4 follow when the developer account and hosting exist.

## Phase O: Production readiness (before hosting other families)

What an operator or a school will ask about before trusting the app with their children's data. Design and targets in `docs/solution-architecture.md` (§§3, 9–15); this phase makes them real. Gates F8 (cloud hosting).

- [x] **O1. Health and pluggable observability.** `GET /api/health` (liveness, and `?ready=1` for Firestore and Keycloak), `docker-compose.obs.yml` joins the shared `observability-platform` (blackbox probe target `fun-learning`), logs via Promtail. _Done 2026-12-06._
- [ ] **O2. Telemetry:** structured JSON logs with request ids and no child data; OpenTelemetry traces and RED metrics per route; dashboards.
- [ ] **O3. SLOs and alerts:** availability 99.5%, practice p95 < 800 ms, AI p95 < 15 s, daily backup success; alert routing.
- [ ] **O4. Security hardening:** move secrets from Docker build args to runtime env (they're visible in the image history today); security headers (CSP, HSTS, frame-ancestors); Dependabot, image scanning and CodeQL in CI; Firestore rules tests in CI.
- [ ] **O5. Backup and restore:** A6 for the home host; Firestore PITR and daily backups when hosted; a monthly restore drill.
- [ ] **O6. Infrastructure as code:** Terraform for a regional stack (app, Keycloak + Postgres HA, Firestore, secrets, edge), staging and production.
- [ ] **O7. Release safety:** tagged images, staged rollout, automatic rollback on failed health checks, the end-to-end smoke test (A5) as a gate.
- [ ] **O8. Privacy flows:** verifiable parental consent at family creation, a parent's export and delete for the family, retention limits, privacy notice; DPIA before the first outside family. (India's DPDP Act, COPPA, GDPR/UK Children's Code; get legal advice.)
- [ ] **O9. Runbooks and support:** incident response, restore, key rotation, account recovery, data requests; a status page.
- [ ] **O10. Load test** of a practice round at 10× the pilot's expected peak.

**Done when** a reviewer can walk through `solution-architecture.md` and find every "Planned" control for Tier 1 either live or consciously deferred.

## Phase F: AI options and billing (planned, gated)

Lets other families use the app with an AI of their choice. Brainstormed 2026-12-05. **Gate before starting:** (1) content rights settled with the school or publisher, which decides whether question banks can be shared per book across families; (2) a short check with 5–10 parents on what they'd use and pay for.

Principles:
- **Books stay with the family; progress stays in the app** (F0).
- **Most use needs no AI.** Book setup is extraction, not AI (apart from reading image-only pages such as Hindi). Question banks are written once per book and shared (if rights allow), so quizzes, levels and progress run without AI calls. AI is on demand: a family's own uploads, deep dives, review cards, extra explanations.
- **Consumer AI subscriptions can't be used by third-party apps** (Claude Pro, ChatGPT Plus, Gemini, SuperGrok). Families bring an API key or an OpenRouter account instead, and the developer's own Claude subscription never powers other families.
- **Different models give different results**, so shared banks always use the recommended model, every output passes the same checks, and models are scored on a per-grade test set before being recommended.

- [ ] **F0. Where each kind of data lives (decided in principle 2026-12-06).**
  - *Book content and question banks:* in each family's own Google Drive (or upload), read through Google's file picker with the `drive.file` permission, which only sees files the parent picks. That avoids hosting school or publisher content without rights, and avoids the security review Google requires for full-Drive access. Banks shared across families only with the school's or publisher's permission (see the gate above).
  - *Accounts, progress, tests and feedback:* in the app's Firestore, as today. A family's Drive can't be the database: no queries, slow reads, sync conflicts, and the access rules couldn't be enforced.
  - *NotebookLM:* fine as a parent's private study companion for the PDFs, but not a data source (no API for scripts to read a consumer notebook). Don't share notebooks containing the books.
  - *Costs to watch:* Firestore's free plan (about 50k reads and 20k writes a day) should cover this family and likely dozens more; beyond that it's a few cents per 100k reads on the pay-as-you-go plan (check current prices before deciding). The real costs are AI for writing banks per family (F4/F5) and hosting (F8).
- [ ] **F1. AI gateway with a model registry** (builds on P3b): tasks × providers (Anthropic, Google, xAI, OpenAI, OpenRouter, Ollama) × recommended models, with capability flags (structured output, vision, Hindi). Same validation and checking pass for every provider.
- [ ] **F2. Per-grade test set and model scoring:** about 50 known-good questions per grade; score each provider and model; show "Recommended" or "Works, lower quality" in settings.
- [ ] **F3. Server-side book setup:** the personal `lighthouse-curriculum` skill becomes the blueprint for a server job (download or upload → text → chapters), not tied to any AI. Cross-platform OCR for image-only pages (open-source OCR, or a vision model through the gateway).
- [ ] **F4. Managed AI (developer's keys) with credits:** daily allowance on the free plan, credit packs and a Plus plan via Stripe on the web. Keys stay on the server; usage is metered per family.
- [ ] **F5. Bring your own AI:** "Connect OpenRouter" (one sign-in covers Claude, Gemini, Grok, GPT on the family's own credit), then direct API keys per provider. Keys are encrypted on the server, write-only in the UI (last 4 characters shown), deletable, and only used server-side.
- [ ] **F6. Usage page for parents:** used vs. remaining per task, monthly estimate, and a link to the provider's billing page for their own key.
- [ ] **F7. Native in-app purchases** (Apple and Google billing, e.g. via RevenueCat) when native apps ship. Purchases and keys are parent-only; parental consent for children's data (India's data-protection law, COPPA).
- [ ] **F8. Cloud hosting** for other families (Phase E's cloud VM item, pulled into this phase): Tier 1 in `solution-architecture.md` §7, after Phase O. Regional stacks (Tier 2) and dedicated school deployments (Tier 3) follow demand.

**Done when** a new family can pick "Included", "Connect OpenRouter" or "Own key", see their usage, and buy more, with question quality checked the same way whatever they choose.

## Phase E: Future

Not scheduled. Revisit once Phases A–D are in daily use.

- **Bot challenger.** An AI rival pops up and challenges a kid to a timed head-to-head on a chapter they've studied. Its difficulty adapts to their mastery level, and it can replay their best previous score as a "ghost". Works for one player, so no classmates are needed.
- **Classmates and competitions.** Invite friends by code into class groups, with leaderboards per chapter and per week, and live head-to-head matches in the style of online console multiplayer (matchmaking, a lobby, real-time scores over Firestore listeners). This needs a safety design before it's built: guardian consent to join, no free-text chat (preset reactions only), and display names only.
- **Away-from-home access.** Tailscale (`tailscale serve` gives an HTTPS `*.ts.net` name), which also enables a service worker for offline mode.
- **Native apps:** moved to Phase M.
- **Cloud hosting.** Move from the home host to a small VM so the app works when the laptop is off (`cm-infra/docs/cloud-vm.md`).
- **More grades and boards** each year (the D3 routine), and i18n.

## Feedback to discuss

Points from tour feedback (`docs/demo.md`), without names or contacts. For each, decide **include** (move it into a phase), **not now**, or **no**, and say why.

| Date | Point (how many raised it) | Decision | Where it went |
|---|---|---|---|
| 2026-12-06 | Family try-out (Grade 3): explanations, page references and 10-question rounds work well; wants **timed tests** for final practice before exams (1) | Include | P7, next; shown in the tour's "You asked, we planned" |
| 2026-12-06 | Developer: iPhone app needs an Apple Developer account first | Not now | M2 deferred; Android (M1) first |
| 2026-12-06 | Family: timed tests only when the student or parent asks; mostly practice mode | Include | P7 shipped opt-in (off by default; student or parent can add one) |
| 2026-12-06 | Grade 6 try-out: all good; keep finished tests to review later, not just at the end (1) | Include | P9a, done |
| 2026-12-06 | Grade 6 try-out: retries keep their history and shuffle questions instead of repeating (1) | Include | P9b, done |
| 2026-12-06 | Grade 6 try-out: a test spans several chapters; give the portions (or upload them) and choose 10/20/30 questions (1) | Include | P9c, P9d done; P9e (photo or PDF) in Release 2 |
| 2026-12-06 | Family: load the books from Google Drive instead of copying between machines; a sign-in at setup, usable by other families too | Include | P8: Drive for desktop now (P8a), in-app Google Drive connection later (P8b); local folder stays the default |

## Related cleanup in sibling repos

- `identity-platform/realms/library-realm.json` still has the invalid `emailTheme: keycloak.v2` that was fixed for fun-learning on 2026-08-09.
