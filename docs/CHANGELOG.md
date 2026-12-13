# Change History

Format loosely follows [Keep a Changelog](https://keepachangelog.com/). Update this file alongside any non-trivial change — it's the fast way to answer "when did X happen and why."


## 2026-12-13 (Firebase sign-in everywhere; the family cloud on Vercel's free plan)

### Changed
- **Sign-in is Firebase Authentication**, on every host. Kids sign in with a username (it becomes a hidden address, `lib/login.ts`), parents with a username or an email. The browser signs in with Firebase and posts its ID token to `/api/session`, which sets a 14-day httpOnly session cookie (`lib/session.ts`); `middleware.ts` checks for it and API routes verify it. Firestore's rules trust the same sign-in.
- **Same user ids:** `npm run -s accounts` lists who is in the database and how they sign in, and `--set "<id>=<username>:<password>"` gives an account from the Keycloak era a Firebase login with its old id, so families, profiles and progress are untouched. Tested on the Mac's test accounts: Kiddo's old history shows under the new sign-in.
- **Family page:** each kid's card shows the username they sign in with; **Password** sets a new password or username, and **Make a login** gives a parent-added profile its own login (`setKidLogin`, `GET /api/family/logins`). Parents with an email can use **Forgot password?**.
- `AI_PROVIDER=none` switches the AI helpers off with a friendly message (Vercel); practice, tests and mock tests don't need AI.
- The emulators are reached at the page's own host from the browser, so a tablet on the Mac's Wi-Fi address works in development.
- **Vercel fix:** firebase-admin's `jwks-rsa` loads `jose` 6 with `require()`, which Vercel's Node runtime refuses (`ERR_REQUIRE_ESM`, every page 500). `package.json` makes `jose` 5.10 (CommonJS build, same API) a direct dependency and overrides it for every package, so a cached install on Vercel cannot keep `jose` 6; it also pins Node 22.x, the same as the Docker image.
- `vercel.json` runs the server code in Mumbai. `docs/setup-guide.md` §6: Vercel's free plan, no card.
- Docs: architecture (overview, sign-in, history of the Keycloak design), solution architecture (v1.1: tiers with the free family tier, identity, security, costs, decisions, risks), setup guide, ROADMAP (Release 1.5 as V1–V9 on Vercel; Cloud Run kept for other families), CI/CD, mobile, user guide, Help, data model, backups, AGENTS.md (the laptop keeps its current version until it moves over), the architecture diagram.

### Added
- **Family on Vercel (V2, V3):** https://fun-learning-khaki.vercel.app; the parent and both kids sign in with their old ids and progress. The stray `home_parent` sign-up and its empty family were removed.
- **Demo family** `demo_parent` / `demo_kid` (password `demo12345`) with three sample Grade 3 chapters written for the demo: `npm run -s demo:family` makes it through the website itself (emulator by default; `-- --real --url <site>`), and `docs/demo.md` says how to share it.
- Android APK built with the Vercel address (manual **Mobile build**).
- ROADMAP: **paused** with a "Resume here" section (state, next steps, how changes reach the kids, why there's no offline mode); V7 now gates Vercel on CI via a GitHub Actions deploy; new V10, Cloud Run for the parent only before any other parent.

### Removed
- Keycloak and NextAuth from fun-learning: `lib/auth.ts`, `/api/auth/*`, `/api/firebase-token`, `FirebaseAuthBridge`, `federatedSignOut`, the `next-auth` package, the Keycloak build args and settings, `scripts/register-home-host.sh`, `scripts/configure-keycloak-realm.sh`, and the Keycloak check in `/api/health`.
- In identity-platform, only fun-learning's realm and login theme (marked retired in its README, architecture and changelog; deleted from the Mac's Keycloak). cm-infra no longer starts identity-platform for fun-learning. Both are local commits until the laptop moves over.

## 2026-12-12 (Release 1 closed; Release 1.5 restructured)

### Added
- `npm run -s family:check` (`-- --real` on the home host): read-only list of each family's profiles, which login opens each, and their XP, quizzes and chapters. **Give to login** now shows on profiles the parent added, with a hint when no kid login exists yet.

### Changed
- Release 1 closed: live on the Windows laptop with real Firestore, both kids on their own logins with their earlier progress.
- ROADMAP: Release 1.5 restructured as the family cloud, C1–C8 (Firebase sign-in keeping today's user ids, Cloud Run, accounts, Books upload in the browser, devices, continuous delivery for web and Android, laptop and Mac roles, showcase); "Where things stand" and decisions brought up to date.
- Docs: user guide (Family page fixes), laptop troubleshooting (a kid sees no progress), mobile (web and app update together), CI/CD (planned Cloud Run delivery), solution architecture (tiers, integration options, decisions, risks).

## 2026-12-12 (Family: rename or remove a kid)

### Added
- **Rename / Remove on each kid's card** (Family page, parents only; `PATCH`/`DELETE /api/family/kids/[id]`, `renameKid`/`removeKid` in `lib/family-server.ts`). Rename changes the name the app shows, not the sign-in name. Remove, for a kid added by mistake, asks for the kid's name typed back, then deletes the profile, its subjects, materials, quiz results, chapter progress and tests, plus the kid's user record when that login owns no other profile, so the login can sign up and join again later. The login itself and pages saved on disk stay. **Give to login** hands a profile, with all its progress, to another kid's own login in the same grade (`handOverKid`): the login's new, empty profile is deleted and the login opens this one, with no copying, so every id stays. For progress that sits on a profile the kid can't sign in to (added by the parent, or under a test login). Refused if that login already has progress of its own. Each card says whether the profile has its own login.

## 2026-12-12 (home laptop fixes)

### Fixed
- **Real Firestore on the home laptop:** `docker-compose.yml` sets `FIRESTORE_EMULATOR_HOST` for every machine, and the Admin SDK obeys it whenever it's set, so with `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` server routes still tried the emulator. `lib/firebase-admin.ts` now clears the emulator variables when not emulating.

### Changed
- The Firebase emulator container only starts with the compose profile `emulator` (`COMPOSE_PROFILES=emulator` in the Mac's `.env.local`); the home laptop doesn't run it (about 1 GB less memory). `web` depends on it only when present.
- `docs/laptop-move.md`: a lighter start for an 8 GB laptop (no `llm-platform`, `--no-deps`), and fixes for emulator errors and slowness. `AGENTS.md`: change only settings on the laptop.

## 2026-12-12 (Books: question folders and the parent Books page, ROADMAP P8a)

### Added
- **Family → Books** (`/dashboard/family/books`, `/api/content`, parents only): the grades and subjects in this computer's books folder with how many chapters have questions, which grades have new questions, **Import** and Import all again, where the books folder is, the kids' added pages, and a history of exports and imports.
- `npm run books:export` (Mac): a dated folder per grade, `Grade 3 – <YYYY-MM-DD HHMMSS>` in `~/Documents/Fun Learning Books`, with the chapter list and checked question banks (~1 MB, no PDFs), to move by hand through the family's Google Drive. `npm run books:import` (`scripts/content/import-new.mjs`): imports the newest folder per grade not yet imported. Logs and state in `<books folder>/_app/`. `import-bank.mjs --folder`. 4 unit tests (`tests/content-pack.test.mjs`).
- Pages a kid uploads are also kept on the home computer as `Kids pages/<kid>/<YYYY-MM-DD HHMMSS> - <subject> - <title>.md` plus the photo.
- ROADMAP D4: grades and subjects set up by a parent from the books folder (Release 2).

### Changed
- P8a settled after trying Google Drive for desktop, rclone and an in-app "Connect Google Drive": each needed more setup than a parent should face (a work-Mac app, a rate-limited shared sign-in, a Google Cloud project). No cloud account or setup in the app; files move by hand. "Resume here" re-ordered.
- Container: the content scripts in the image; the books folder mounted at `/content` (`CONTENT_HOST_DIR`, `APP_UID`/`APP_GID`).
- `bank-lib.mjs`: `contentRoot()`.
- Personal skills (outside git): `lighthouse-curriculum` writes to `CURRICULUM_DIR`; `fun-learning-question-bank` runs `books:export` after importing.

## 2026-12-07 (Release 1: Claude's part)

### Added
- **A5:** `npm run test:smoke`, a Playwright end-to-end check (sign up → join the family → finish a Grade 3 round → My history; removes what it created), run after each deploy on the Mac. Unit tests for the AI-answer clean-up (now `lib/quizNormalize.ts`) and `canAccessProfile`; hosted CI now runs `npm test` (33 tests).
- **A6:** `npm run backup:firestore` and `restore:firestore` (Admin-SDK JSON, Spark plan; restore only into an empty database). cm-infra's `cm backup` includes it via a new `cmd` backup kind (self-tested).
- **A7:** `npm run progress:move` exports the kids' progress from the Mac and imports it onto their new laptop accounts, remapping profile, family, chapter, subject and test ids; dry run by default, refuses to run twice.
- **M1 prep:** `capacitor.config.ts` allows the Keycloak host so sign-in stays in the app; the Android workflow uses a fixed debug key from the `ANDROID_DEBUG_KEYSTORE_B64` secret so updates install in place; install steps in `docs/mobile.md`.
- ROADMAP "Resume here": the remaining Release 1 steps for the family, in order.

### Changed
- `scripts/curriculum/firestore.mjs`: `--database <name>` targets a scratch emulator database for tests.
- Tour edition "Release 1 under way", video re-recorded; architecture diagram: backups live, CI with smoke test.
- Home-host, backup, mobile and solution-architecture docs.

## 2026-12-07 (Release 1 plan)

### Changed
- ROADMAP: Release 1 (MVP at home) planned item by item in two tracks (Claude on the Mac; a parent at a console or device), with dependencies and a "done when". New item **A7**: carry the kids' Mac progress onto their laptop accounts.
- User guide: moving to the laptop no longer means starting from zero.

## 2026-12-06 (Release 0: history, retries, portions; Grade 6 try-out)

### Added
- **My history** (`/dashboard/history`, clock icon in the header; ROADMAP P9a): every school-book practice round and mock test, newest first, filterable by mock/practice and by test (`?assessment=`); each opens question by question with the answer given, the right answer, the explanation and the page. Answers given are now stored (`quiz_results.answers[].given`).
- **Retries without repeats** (P9b): a mock retry avoids questions used in earlier attempts of the same test until they run out, and shuffles each question's options per attempt. Test cards show "N attempts: review them" and the mock start screen shows the attempt number.
- **Paste the portions** (P9c, `lib/portions.ts`, 5 unit tests): in Add a test, paste the school's portions text and "Find the chapters" picks the subject and ticks every chapter named by title or number.
- **Choose the size at the start** (P9d): 10, 15, 20 or 30 questions (up to the pool) with a suggested time.
- ROADMAP **Releases**: Release 0 (Mac pilot, closed), Release 1 (MVP at home), Release 2, Release 3, Later. P9e (portions from a photo or PDF) planned for Release 2.

### Changed
- Practice rounds started from a test store `assessment_id`, so they show under that test's attempts.
- Product tour: edition "December 2026: Release 0", new Mock and History scenes (9 in all), updated roadmap and "You asked, we built". Video re-recorded.
- Architecture diagram, solution architecture, data model, help and user guide updated.

## 2026-12-06 (timed mock tests, Google Drive plan)

### Added
- **Timed mock tests, opt-in** (ROADMAP P7). Off by default; on a test in My tests, the student or a parent can add one (10–30 questions, a time limit). `/dashboard/mock`: timer, question map, no hints, changeable answers, hands itself in at zero, resumes after a reload on the same device; the end screen shows score, time, per-chapter results and each wrong answer with its explanation and page. `lib/mock.ts` holds the picking, grading and clock logic (7 unit tests, 22 in all). Stored on `assessments.mock` and as a `quiz_results` entry with `mode: "mock"`; no rules change.
- ROADMAP **P8**: content packs from Google Drive. Now via Google Drive for desktop and `CURRICULUM_DIR` (steps in `docs/curriculum-sources.md`); later an in-app "Connect Google Drive" for any family. The local folder stays the default.

### Changed
- Short-answer and multiple-choice grading now lives in one place (`isAnswerCorrect` in `lib/mock.ts`), used by practice and mock tests.
- Help, user guide and `docs/home-host.md` describe mock tests and the Drive option.

## 2026-12-06 (Grade 6 question banks)

### Added
- Grade 6 question banks: all 42 chapters with text, 30 questions each (Maths 15, English 9, Geography 6, Global Perspectives 4, Physics 3, Biology 3, History 2). Written outside git from the Grade 6 content pack (every subject except Marathi and Orion) and imported on the Mac.

### Changed
- Default subjects for `bank:check`/`bank:import` now include Physics, Chemistry, Biology, History, Geography, Computing and French, and My school books has an icon for each.
- `docs/home-host.md`: load each grade folder (Grade 3 and Grade 6) on the home host; the Android app shows the same chapters because it opens the home host.

## 2026-12-06 (solution architecture, test accounts, timed-tests plan)

### Added
- **`docs/solution-architecture.md`**: the high-level design in arc42/C4 form, with today's status and the target for each part: principles, quality targets per tier, context and container views, sign-in/practice/content/feedback flows, four deployment tiers, data classification and tenancy, security controls and a STRIDE threat model, privacy law and data residency, availability and DR, scalability, observability, operational readiness, cost model, extension points, risks, and customer questions.
- **Architecture diagram** `public/architecture/hld.svg`, generated by `scripts/architecture/build-hld.py` (components marked live / next / planned).
- **`/architecture`** (public, "How it's built"): the diagram, the four ways to run it, and answers on security, privacy, residency, sign-in, recovery, monitoring, operations and cost. Linked from the tour and the footer.
- **`GET /api/health`** (liveness; `?ready=1` also checks Firestore and Keycloak) and **`docker-compose.obs.yml`**, which plugs the app into the shared `observability-platform` (`obs_net`); its blackbox probe target `fun-learning` was added there.
- Help page lists all three dev test accounts: the parent, the Grade 3 kid (`e2ekid1795917279` / `kiddo12345`) and the Grade 6 kid (`e2ekid21795917664` / `sunny12345`). Their passwords were reset in the local Keycloak, and identity-platform's realm file now creates them too.

### Changed
- ROADMAP: first family try-out recorded; **P7 timed mock tests** planned from that feedback; **Phase M** is Android first, iPhone after an Apple Developer account; new **Phase O** (production readiness: telemetry, SLOs, security hardening, backups, IaC, release safety, privacy flows, runbooks, load test); new decisions; first rows in "Feedback to discuss".
- Product tour: timed tests in the current phase, Android-first phone apps, a "Timed mock tests" item to vote on, and the first "You asked, we planned" entry. Video re-recorded.
- `docs/architecture.md` is now the low-level design and points to the HLD.

## 2026-12-06 (product tour, feedback, Grade 3 banks complete, plans)

### Added
- **Product tour** (`/demo`, public): a one-minute auto-playing walk-through with mock screens and sample data (sign-up, school books, adaptive practice, explanations, tests, Family page, what's next), the phases built and planned, and "You asked, we planned". `?play=1` starts it on load. Linked from the home page, Help, Contact and the footer. Content lives in `lib/demo.ts`.
- **Feedback form** on the tour: role, usefulness, thumbs up/down on planned items, willingness to pay, comments, optional name and contact. `POST /api/demo-feedback` (no sign-in; per-address limit, honeypot) cleans it with `lib/demoFeedback.ts` (4 unit tests, 15 in all) and stores it in `demo_feedback`, which clients can't read (explicit deny in `firestore.rules`). `npm run -s feedback:list` summarises it as Markdown without names or contacts.
- **Demo video** `docs/demo/fun-learning-tour.webm` (+ poster), recorded with `scripts/demo/record-tour.mjs`. How each phase updates the tour and triages feedback: `docs/demo.md`.
- Grade 3 question banks finished: all 65 chapters with text, 30 questions each (written outside git, imported on the Mac). Hindi and Technology are now default subjects, with icons on My school books.
- `docs/home-host.md` → "Loading school-book questions"; `docs/user-guide.md` → a try-out plan for the Mac, then the laptop.

### Changed
- ROADMAP: current status, an "Architecture at a glance" summary, "How a phase ends" (tour, feedback, triage), new decisions (where book content lives, the tour, phone apps), **Phase M** (Android sideload, iPhone via Xcode or TestFlight, device-switch test, store builds later), **F0** (books in each family's Google Drive, progress in Firestore, NotebookLM not a data source, cost notes), and a "Feedback to discuss" table.
- `docs/architecture.md`: an overview diagram of today's two environments and the Phase F target; directory map updated.
- `docs/mobile.md`: what the manual mobile build really produces (the Android debug APK installs by sideloading; the iOS build is simulator-only).

## 2026-12-05 (assessments: P5)

### Added
- **My tests** (`/dashboard/assessments`): a student or guardian adds a test with its date, subject and chapters (the portions), plus optional notes. The dashboard counts down to the next one; each test shows a Ready bar and each chapter's mastery; **Practise for this test** (`/dashboard/practice?assessment=…`) mixes questions from those chapters and saves progress to each chapter (a chapter only moves up when answered right at the new level, never down).
- `assessments` collection (access follows the profile; verified in the emulator: kid creates and deletes own, parent reads, stranger denied). `readinessOf` in `lib/adaptive.ts` with a test (11 tests now).
- The import now lists every chapter of the grade, so any chapter can go into a test; chapters without a bank show as "coming soon".
- `npm run tests:pending` (`scripts/curriculum/list-tests.mjs`): upcoming tests and which of their chapters still need questions, for "make practice questions for the upcoming test". Firestore connection shared in `scripts/curriculum/firestore.mjs`.

### Changed
- Help and user guide: adding a test in the app is now the easiest way to hand portions to the question-bank step.

## 2026-12-05 (school-book practice: P3a and P4, Phase F planned)

The Grade 3 student can now practise chapters from his own school books at rising difficulty. Plan: `docs/ROADMAP.md` Phase P; AI choice and billing for other families: Phase F.

### Added
- **My school books** (`/dashboard/books`): the family's imported chapters by subject, with New / Practising / Strong and the next level on each card. Reached from a dashboard card and a header icon.
- **Adaptive practice** (`/dashboard/practice?chapter=…`): up to 10 questions at Warm-up, Core and Challenge; 2 right in a row moves up, 2 wrong moves down. A level meter, a "Level up!" moment, the chapter page to re-read after each answer, and a "Read these again" list at the end. XP is 10, 15 or 20 by level. Progress (`chapter_progress`) picks up where the last round ended and avoids recently seen questions. Rounds are also written to `quiz_results`, so the Family page counts them.
- `lib/adaptive.ts` (pure level logic) with 10 unit tests: `npm test` (`tests/adaptive.test.mjs`, Node's built-in runner).
- `scripts/curriculum/import-bank.mjs` (`npm run bank:import`): imports a grade's banks for one family into `curriculum_chapters` + `curriculum_banks` (emulator by default; real Firestore only with `--real` on a machine configured for it). `npm run bank:check` (`build-bank.mjs --check`) validates banks however they were written. Shared checks moved to `scripts/curriculum/bank-lib.mjs`.
- Firestore rules: `curriculum_chapters` / `curriculum_banks` readable by members of the owning family only, never client-written; `chapter_progress` follows the profile. Verified in the emulator: kid and parent can list and read, a stranger and a signed-out request are denied, a kid can't modify questions.
- First Grade 3 banks (written by Claude in Claude Code from the school books, outside git): Maths Addition and Subtraction, Maths Multiplication, Science Forces in Action, 30 questions each.
- ROADMAP **Phase F** (AI options and billing for other families): gateway and model registry, per-grade test set, server-side book setup, credits via Stripe, OpenRouter or own keys, usage page, native in-app purchases. Gated on content rights and a parent check.

### Changed
- Daily-streak update moved to `lib/streak.ts`, shared by the quiz and practice pages.

## 2026-12-05 (assessment prep: content packs and question banks)

Grade 3 quizzes were testing about Grade 1 skills: the prompt named no chapter or skill, and the generic NCERT list didn't match the school's books. Plan: `docs/ROADMAP.md` Phase P.

### Added
- **Content packs** (`docs/curriculum-sources.md`): a student's own school books, extracted on the parent's machine into `CURRICULUM_DIR` (outside the repo) by a personal source adapter (the `lighthouse-curriculum` Claude skill, not in git).
- **`scripts/curriculum/build-bank.mjs`**: builds a leveled question bank per chapter with Gemini (skills, then 10 questions each at Warm-up, Core and Challenge, with page references), then runs structural checks and a blind checking pass. Skips unchanged chapters and refuses to write inside the repo. Dry run verified on all 44 Grade 3 chapters (Maths, English, Science, Global Perspectives).
- `CURRICULUM_DIR` and `GEMINI_BANK_MODEL` in `.env.example`; `.gitignore` guards for `_rag/`, `_bank/` and `curriculum-data/`.

## 2026-11-29 (kids' own accounts: Phase B)

Kids now sign up themselves and link to a parent with a family code. Plan: `docs/ROADMAP.md` Phase B.

### Added
- **Onboarding** (`components/OnboardingModal.tsx`, `POST /api/onboarding`): a new account chooses "I'm a student" (name, grade, optional family code) or "I'm a parent" (creates a family and shows its code).
- **Family page** (`/dashboard/family`). Parents see the code (copy, "Get a new code") and each kid's XP, streak, quizzes in the last 7 and 30 days, average score, weak topics and recent quizzes. Kids without a family can enter a code there (`POST /api/family/join`).
- **`GET /api/me`** returns the user's role and family. It also migrates legacy parent-owned profiles, giving a parent who already had profiles a family automatically.
- New collections `users`, `families` and `family_codes`, written only by `lib/family-server.ts`. Codes are 6 characters without 0/O/1/I/L, matched case- and dash-insensitively.
- `scripts/configure-keycloak-realm.sh` applies the sign-up settings to an existing realm.

### Changed
- **Profile access:** `profiles.parent_user_id` replaced by `owner_user_id` + `member_user_ids` (owner + family guardians). `firestore.rules` and the Admin-SDK routes (`lib/profileAccess.ts`) check membership; clients can't change membership or write users/families. Verified with 21 rule checks (parent, kid and stranger) plus API error paths (wrong code, regenerated code, double onboarding, non-member AI request).
- **Keycloak realm:** username sign-up (email and last name optional), no email verification, password policy `length(8) and notUsername` (identity-platform `realms/fun-learning-realm.json`).
- Learners go straight to their own profile (no picker, no switch button). The guardian's picker explains the family code when no kids are linked yet.
- `DEFAULT_SUBJECTS` moved to `lib/subjects.ts` (no Firebase import) so server routes can seed subjects; `lib/db.ts` re-exports it.

## 2026-11-29 (family-ready foundation: Phase A)

Groundwork for the kids using the app for real from a Windows home host, while development continues on the Mac. Plan and decisions: `docs/ROADMAP.md`.

### Removed
- **Demo login** (`CredentialsProvider` in `lib/auth.ts`, `lib/demoLogin.ts`, the demo UI in `SignInCard` and `/help`). Keycloak is the only sign-in. `/help` shows the dev test account only when the emulator flag is on.
- **Cloud Storage.** Photos are posted to `/api/ocr` as multipart form data (image only, ≤ 8 MB) and discarded after text extraction; `study_materials.image_url` is now optional/legacy. Removed `storage.rules`, the Storage emulator (port 9199) and the client Storage SDK. This keeps `fun-learning-dev` on the free Spark plan.

### Added
- **"Create an account"** on the landing page. Opens Keycloak's registration form via the `/protocol/openid-connect/registrations` endpoint, because Keycloak 26.0 ignores OIDC `prompt=create` (verified: same params give the login form on `/auth` and the register form on `/registrations`).
- **Emulator persistence.** The emulator imports `emulator-data/export` on start and exports on stop (`exec` so firebase-tools gets SIGTERM; `stop_grace_period: 60s`). The export goes in a subfolder because firebase-tools deletes the target first, which fails with `EBUSY` on a bind-mount root. Verified a probe document survives `docker restart`. `emulator-data/` is gitignored and in `cm backup`.
- **Home host support:** `docs/home-host.md` (Windows laptop on the LAN, real Firestore), `scripts/register-home-host.sh` (adds the host's redirect, web origin and post-logout URIs to `fun-learning-app`; idempotent), and identity-platform's new `KC_PUBLIC_URL` override for `KC_HOSTNAME`.
- `docs/ROADMAP.md`.

## 2026-08-09 (real curriculum content + local-first AI)

Two things stood between the demo shell and a real product: subjects were empty containers with nothing to actually study, and AI features depended on an unconfigured `GEMINI_API_KEY` placeholder. Both fixed.

### Added
- **Real curriculum data** (`lib/curriculum.ts`) — Grade 3 CBSE (NCERT Math-Magic, Marigold, "Our Wondrous World" EVS) and Grade 6 IGCSE (Cambridge Primary Stage 6 — the actual framework for an 11-year-old; true Cambridge IGCSE exams start around Grade 9) chapter/unit titles, sourced from NCERT and Cambridge's official curriculum framework docs. Dashboard subject cards now have a "Browse topics" disclosure (`components/SubjectCard.tsx`) so a kid can see real topic names, not an empty progress bar.
- **Subjects are now grade-specific**, matching each grade's real subject set instead of a shared fixed 4: Grade 3 CBSE → Math/English/EVS (CBSE doesn't split Science and Social Studies at this grade); Grade 6 IGCSE → Math/English/Science/Global Perspectives (Cambridge Primary has no "Social Studies"; Global Perspectives is its closest humanities-style subject). `lib/db.ts`'s `DEFAULT_SUBJECTS` is now `Record<Grade, ...>`, `seedDefaultSubjects(profileId, grade)` takes the grade.
- **Local-first AI provider** — new sibling repo `../llm-platform` (shared local Ollama, same pattern as `identity-platform`/`observability-platform`), `lib/ai.ts` facade dispatching to `lib/ollama.ts` (default, `AI_PROVIDER=ollama`) or the existing `lib/gemini.ts` (`AI_PROVIDER=gemini`). No API key or per-token cost by default. See `docs/architecture.md` "AI provider".

### Fixed
- **`/api/ocr` and `/api/generate-quiz` always 403'd in the default local setup** — `lib/firebase-admin.ts`'s Firestore admin client never pointed at the emulator (the client SDK's `connectFirestoreEmulator` has no admin-SDK equivalent; it needs the `FIRESTORE_EMULATOR_HOST` env var set before first use). So every admin-SDK profile-ownership lookup silently queried real Firestore, found nothing (the profile only exists in the emulator), and returned 403 Forbidden — almost certainly the exact `generate-quiz` 403 seen in an earlier bug report's network tab. Fixed by setting `FIRESTORE_EMULATOR_HOST` in `getAdminApp()` when `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, with the same explicit host-override pattern as `KEYCLOAK_INTERNAL_ISSUER`/`OLLAMA_URL` (`docker-compose.yml` sets it to `firebase-emulator:8080`; defaults to `localhost:8080` for `npm run dev`). Verified end-to-end through the real app (not just llm-platform directly): login → create profile/subject → `/api/generate-quiz` and `/api/ocr` both return 200 with real content.
- **`gemma3:4b` doesn't reliably follow an abstract JSON schema** the way Gemini's `responseSchema` enforces server-side — observed returning a quiz question's `options` as one long string instead of `string[]`, which would have crashed the quiz UI's `.map()`. `lib/ollama.ts` now gives the model a concrete one-shot example in the prompt (smaller models follow examples much better than abstract type descriptions) and defensively normalizes the parsed response regardless, so a bad completion degrades gracefully instead of crashing.

### Changed
- `lib/gemini.ts`'s client is now a lazy singleton (`getClient()`) — it's imported by `lib/ai.ts` regardless of which provider is active, so eagerly constructing it at module load would throw on a missing `GEMINI_API_KEY` even when Ollama is the active provider.
- `app/api/ocr/route.ts`, `app/api/generate-quiz/route.ts`, `app/api/generate-flashcards/route.ts` now import from `lib/ai.ts` instead of `lib/gemini.ts` directly.

### Documented
- The parent/multi-kid-profile model is confirmed intentional (one parent login, multiple kid profiles underneath); individual student logins are a distinct future phase, not started — see `docs/architecture.md` "The parent/profile model".

## 2026-08-09 (post-migration bugfixes: Firestore denied, already_logged_in)

Found via a real browser test right after the identity-platform migration above: sign-in succeeded but the dashboard showed a permanent "Firestore denied this request" error, and signing out then back in failed with Keycloak's `already_logged_in`/`RESTART_AUTHENTICATION_ERROR`. Root-caused and fixed both, plus one latent misconfig their logs also surfaced.

### Fixed
- **Firestore permission-denied despite a successful sign-in** — root cause: `lib/firebase.ts` emulated Firestore/Storage but left Firebase Auth pointed at the real service, so the real custom-token-derived ID token was never recognized by the emulated Firestore (`request.auth` came back null). Fixed by emulating Auth too (`connectAuthEmulator`, new `auth` block in `firebase.json`, `Dockerfile.emulator` now starts `--only firestore,storage,auth`, `docker-compose.yml` publishes `9099`). Verified end-to-end: minted a real custom token via `/api/firebase-token`, exchanged it against the Auth emulator, and confirmed a Firestore write/read with that uid succeeds while an unauthenticated request is still denied.
- **`already_logged_in` on re-login after sign-out** — root cause: signing out only ended the local NextAuth session, never Keycloak's own SSO session, so Keycloak still considered the browser logged in on the next visit. Fixed with federated logout: the NextAuth `jwt` callback now captures `account.id_token`; a new `app/api/auth/keycloak-logout-url` route builds Keycloak's `end_session_endpoint` URL with `id_token_hint`; `lib/federatedSignOut.ts` calls that route, clears the local session, then redirects the browser there. Wired into `DashboardShell`'s sign-out button and `ProfileProvider`'s error-card sign-out button (replacing plain `signOut()` in both).
- **Keycloak rejected the logout redirect with "Invalid redirect uri"** — surfaced while verifying the fix above: Keycloak 18+ validates `post_logout_redirect_uri` against a client attribute (`post.logout.redirect.uris`) that's separate from the login `redirectUris` and was never set. Fixed in `identity-platform`'s `realms/fun-learning-realm.json` (`clients[0].attributes["post.logout.redirect.uris"] = "http://localhost:3000/*"`) and live-patched on the running realm via the Admin API.
- **`Failed to find EMAIL theme keycloak.v2`** on registration/verification emails — copy-paste from `library-realm.json`, which has the same latent bug (not fixed there; out of scope, flagged for later). Removed the invalid `emailTheme` field from `identity-platform`'s `realms/fun-learning-realm.json` and live-patched the running realm to the valid `keycloak` theme.

### Added
- `/help` now lists both local test accounts side by side: the Keycloak test user (`parent1@example.com` / `parent12345`, needs `identity-platform` running) and the zero-setup demo account.

## 2026-08-09 (Keycloak moved to identity-platform)

### Changed
- **Keycloak infrastructure removed from this repo entirely** — moved to the sibling `identity-platform` project (a shared multi-app Keycloak deployment, `../identity-platform`), which already existed and has an established onboarding convention (`docs/ONBOARDING.md`, realm-per-app, no Keycloak in any consumer app's own compose). Removed: `docker-compose.yml`'s `keycloak` service, the `keycloak/realm-export.json` file, the `extra_hosts: host-gateway` Docker networking trick. fun-learning is now a pure consumer, same as identity-platform's other registered apps.
- **`lib/auth.ts` rewritten** to use explicit endpoint-splitting instead of Docker networking tricks: `issuer`/`authorization` point at the public `KEYCLOAK_ISSUER` (browser-reachable, also what Keycloak stamps into every token's `iss` claim), while `token`/`userinfo`/`jwks_endpoint` point at `KEYCLOAK_INTERNAL_ISSUER` (`http://host.docker.internal:3510/...` inside Docker, native to Docker Desktop, no extra config). `wellKnown` is explicitly disabled so NextAuth doesn't attempt a well-known-discovery fetch against the public URL from inside the server (which would fail in Docker). Traced through next-auth v4's actual source to confirm this behavior before relying on it.
- fun-learning registered in identity-platform's realm registry as `realms/fun-learning-realm.json` — a single confidential client (`fun-learning-app`), not the platform's usual `{app}-frontend`/`{app}-backend` pair, because fun-learning is a server-rendered NextAuth app, not an SPA + separate backend. Documented this as a new general pattern in identity-platform's own `docs/ONBOARDING.md` § "Server-rendered app pattern (NextAuth-style)" for future apps built the same way.
- Test user credentials unchanged in spirit, updated in form: `parent1@example.com` / `parent12345` (was `parent1`/`parent12345` — now matches identity-platform's `registrationEmailAsUsername` convention). Keycloak now runs on port **3510** (identity-platform's platform-wide port), not the fun-learning-local 8180 used previously.

## 2026-08-09 (local Keycloak + real Firebase credentials)

### Added
- Real Firebase credentials filled into `.env.local` (client config + service account) — the `/api/firebase-token` custom-token bridge now works for real, verified end-to-end (custom token → real Firebase ID token exchange, both succeeding).
- Local Keycloak (`docker-compose.yml`'s `keycloak` service, `keycloak/realm-export.json`) — realm `fun-learning`, client `fun-learning-app`, test user `parent1`/`parent12345` pre-imported. Real OIDC login (authorization code + PKCE) now works locally with zero setup, verified end-to-end via a full simulated browser flow (login form submission → callback → server-side token exchange → session with real Keycloak identity).
- Solved the same class of dual-hostname problem the Firebase emulator had, but differently: Keycloak embeds a hostname in its issued tokens' `iss` claim, so the browser and the app's own server must resolve Keycloak via the *same* hostname or token validation fails. Fixed via `KC_HOSTNAME=localhost` (fixed on the Keycloak container) + `extra_hosts: ["localhost:host-gateway"]` (on the `web` service, making `localhost` inside that container resolve to the host machine) — see `docs/architecture.md` → "Local Keycloak".
- Port 8180 for Keycloak (not its default 8080) to avoid clashing with the Firestore emulator's port.
- Generated a real `NEXTAUTH_SECRET` (was a placeholder string).

## 2026-08-08 (sign-in error clarity)

### Fixed
- Clicking "Sign in with Keycloak" without a real `KEYCLOAK_ISSUER` configured redirected back with `?error=OAuthSignin`, shown as a generic "check your details and try again" — misleading, since there's nothing to check, Keycloak just isn't reachable yet. `components/SignInCard.tsx` now recognizes `OAuthSignin`/`OAuthCallback`/`Callback`/`OAuthCreateAccount` and explains that Keycloak isn't set up, auto-expanding the demo login form as the fallback. `CredentialsSignin` (wrong demo password) also gets its own clearer message.
- `docs/setup-guide.md` §3 and `CLAUDE.md`'s Local setup section now document this as expected behavior, and note that rules deployment (`firebase-tools deploy`) is only needed once `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` is switched to `false` — not for local testing with emulators.

## 2026-08-08 (dashboard dead-end fix)

### Fixed
- **Dashboard sign-out dead end.** The "Sign out" button in `DashboardShell.tsx` only rendered inside the `{activeProfile && ...}` block — so if `ProfileProvider`'s error card showed (e.g. Firebase not configured yet), there was no way to sign out and start over. The error card is a `fixed inset-0 z-50` overlay, so even the header's other buttons underneath it were unreachable. Fixed by (1) always rendering Sign Out in the header regardless of profile state, and (2) adding "Try again" / "Sign out" actions directly into the error card itself.
- `/api/firebase-token` returned a bare 500 with no body on failure (almost always caused by placeholder `FIREBASE_ADMIN_*` values). Now returns a clear JSON error message and logs server-side, pointing at `docs/setup-guide.md` §1d.
- `ProfileProvider`'s `friendlyFirebaseError` only recognized real Firestore's `permission-denied` code; the emulator's raw rules-evaluation error (`false for 'list' @ L16`) fell through to a generic, unhelpful message. Broadened detection to cover both and explain the likely root cause (the `/api/firebase-token` bridge failing).

## 2026-08-08 (Firebase emulators)

### Added
- Firestore + Storage now run as local emulators by default (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, `Dockerfile.emulator`, `firebase.json`, `.firebaserc`, new `firebase-emulator` service in `docker-compose.yml`). Reason: Google now requires the Blaze (pay-as-you-go) plan to enable real Cloud Storage, even for $0 usage — emulating avoids needing a card on file just to test locally. Firebase Auth stays real (doesn't require Blaze, and the custom-token bridge needs it). `lib/firebase.ts` resolves the emulator hostname differently for server-side (docker-compose service name) vs. client-side (localhost) code — same class of problem as the Keycloak Docker-networking split.
- Emulator UI at `http://localhost:4000` for inspecting local Firestore/Storage data while testing.

## 2026-08-08 (self-hosted runner fix)

### Fixed
- `deploy-local.yml` failed twice on first real runs: (1) `docker compose --env-file` came back "unknown flag" because an isolated `DOCKER_CONFIG` didn't carry over `cli-plugins/`; (2) `error getting credentials ... keychain cannot be accessed` because the runner's launchd background session has no GUI/keychain access, and Docker's registry resolution hits the credential store even for public images. Fixed via an isolated Docker config (`~/actions-runners/fun-learning/.docker`, no `credsStore`, `cli-plugins/` copied over) loaded through the runner's `.env` file, plus pre-pulling the Dockerfile's base images interactively so resolution is a local cache hit, not a fresh registry round-trip. Full writeup: `docs/ci-cd.md`.

## 2026-08-08

### Added
- Demo login (`CredentialsProvider` "demo" in `lib/auth.ts`, credentials in `lib/demoLogin.ts`) so the app is testable before a real Keycloak realm exists. Shown on the new `/help` page. **Must be removed before any real deployment** — flagged in `CLAUDE.md`.
- `/help` and `/contact` public pages, richer landing page copy (feature highlights, "How it works"), shared `components/Footer.tsx`.
- Dark mode: `darkMode: "class"` in Tailwind, CSS-variable theme tokens (`--background`, `--foreground`, `--surface`, `--surface-muted`, `--muted`, `--line`, `--line-strong`), no-flash bootstrap script in `app/layout.tsx`, `components/ThemeToggle.tsx`. Respects OS/browser preference by default, remembers manual overrides.
- `docs/` folder (this document, plus architecture, user-guide, data-model, backup, setup-guide, ci-cd, mobile).
- GitHub Actions CI workflow (cloud, lint/typecheck/build validation on every push/PR).
- Self-hosted-runner deploy workflow for local Docker Desktop testing on pushes to `main`.
- Capacitor scaffolding (config + npm scripts) for future iOS/Android wrapping — no platform builds run automatically.

### Fixed
- `lib/firebase-admin.ts` was eagerly parsing the Firebase service-account key at module-import time, which crashed `next build` (and any Docker build) whenever real credentials weren't present yet. Made `getAdminAuth()`/`getAdminDb()` lazy.
- `components/ProfileProvider.tsx` and the dashboard/upload/quiz/revision pages had no error handling around Firestore calls — a failure (e.g. placeholder Firebase config) left the UI stuck on an infinite loading spinner with no explanation. Now surfaces a specific, actionable error message.
- Landing/meta copy changed from grade-specific wording ("Grade 3 CBSE and Grade 6 IGCSE") to "school kids" for public-facing copy (landing page, meta description, manifest, README). Internal docs (`CLAUDE.md`, data model) still document the actual grade values since they're a real schema constraint.

## 2026-08-08 (earlier)

### Added
- Docker containerization: multi-stage `Dockerfile` (Node 22 Alpine, `output: "standalone"`), `.dockerignore`, `docker-compose.yml` wiring `.env.local` as both build args (`NEXT_PUBLIC_*`, baked into the client bundle) and runtime env.
- README Docker section documenting the `--env-file .env.local` requirement.

## 2026-08-08 (initial)

### Added
- Initial MVP scaffold: Next.js 14 App Router + TypeScript + Tailwind, NextAuth + Keycloak, Firebase client/admin split with a custom-token bridge for Firestore rule enforcement, Gemini-backed OCR/quiz/flashcard generation, gamified dashboard (profiles, XP, streaks), upload flow, quiz engine with confetti, Exam Revision Hub, PWA manifest/icons/install prompt.
- `firestore.rules`, `storage.rules`, `firestore.indexes.json`.
- `CLAUDE.md` (stack, code standards, child-friendly design system, known follow-ups).
