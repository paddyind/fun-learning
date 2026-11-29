# Roadmap

Where Fun Learning goes from the current MVP. `CHANGELOG.md` records what is done; this file records what comes next and in what order. When an item ships, move it to the changelog and tick it off here.

_Last reviewed: 2026-11-29._

## Goal for the next few months

The two kids use the app for real schoolwork, from a phone or a laptop browser. They sign up themselves, and their progress persists from one session to the next. Every grade's curriculum is already loaded, so they can practise any chapter without uploading anything. Uploads, typed topics and photos are only for going deeper on a topic. Before they move up a grade (around March 2027), the next grade's content is ready and their history carries over.

## Where things stand

- The MVP works locally in Docker Desktop: Keycloak login (via `identity-platform`), kid profiles, upload and OCR, AI quizzes and flashcards (Ollama via `llm-platform`), the revision hub, and dark mode.
- **The curriculum is only a list of titles** (`lib/curriculum.ts`). Quizzes come only from uploaded material, and grades are a hardcoded union in `lib/db.ts`.
- The app has no automated tests yet.

## Decisions (2026-11-29)

| Question | Decision | Consequence |
|---|---|---|
| Where data lives | **Real Firestore** in `fun-learning-dev`, on the free Spark plan | Data doesn't depend on any laptop. Photos aren't stored (they go straight to OCR), so Cloud Storage and the Blaze plan aren't needed. The emulator stays for development only. |
| How kids sign up | **Username and password, plus a family code** from the parent | No email needed. Each kid owns their profile, and the parent sees their progress. |
| Mobile | **Installable web app first** (Add to Home Screen) | No app stores or signing. Native Capacitor builds come later. |
| Where it runs | **Home host: the Windows laptop**, reached over home Wi-Fi (`http://<home-host>:3000`) | Phones need one stable URL, and Keycloak accounts live in that host's Postgres. No Tailscale for now, so it's home-only and has no offline mode (that needs HTTPS). |
| Where development happens | **The Mac**, with the local emulator | Changes are pushed and pulled on the home host. Dev never touches real data. |

## Phase A: Family-ready foundation (about 1 weekend)

Nothing here is visible to the kids, but every later phase depends on it.

- [x] **A1. Keep the repo intact across machines.** All work pushed to `origin/main`. Machine-specific values live only in each machine's `.env.local` / identity-platform `.env`, moved via `cm secrets`. `cm backup` now includes `emulator-data/`.
- [x] **A2a. No Cloud Storage.** Photos go to `/api/ocr` as multipart and only the text is kept. `storage.rules` and the Storage emulator are removed.
- [x] **A2b. Dev data persists.** The emulator imports `emulator-data/export` on start and exports on stop (verified across a restart).
- [ ] **A2c. Real Firestore on the home host.** Initialise Authentication in the console, deploy rules and indexes, and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` on the laptop (`docs/home-host.md` steps 1 and 4). _Needs you: Firebase login._
- [x] **A3a. LAN-ready configuration.** identity-platform's `KC_PUBLIC_URL` and `scripts/register-home-host.sh` (registers redirect, origin and logout URIs). Step-by-step guide in `docs/home-host.md`.
- [ ] **A3b. Bring up the Windows laptop** following `docs/home-host.md` (reserved IP, firewall rule, env values, `cm up`, register script, phone check). _Needs you: on the laptop._
- [x] **A4. Demo login removed.** The landing page has "Sign in" and "Create an account" (Keycloak's registration form).
- [ ] **A5. A minimal safety net:** one Playwright smoke test (sign up → choose a chapter → finish a quiz → see it in history) in `ci.yml`, plus unit tests for `lib/ollama.ts` normalization and the route ownership checks.
- [ ] **A6. Firestore backup on Spark:** a script that dumps every collection to JSON with the Admin SDK, because `gcloud firestore export` needs Blaze. Hook it into `cm backup`.

**Done when** a phone on the home Wi-Fi opens the app on the laptop, signs in, and finds its history after every container restarts, and the Mac can keep developing with `git pull` / `git push`.

## Phase B: Kids' own accounts (about 1 weekend)

- [x] **B1. Realm changes:** username sign-up with email and last name optional, no email verification, password policy `length(8) and notUsername`, brute-force protection (already on). In `identity-platform/realms/fun-learning-realm.json` for new realms, and `scripts/configure-keycloak-realm.sh` for existing ones. _Changed from the plan:_ roles live in Firestore (`users.role`), not as Keycloak realm roles, because they only gate UI.
- [x] **B2. First-login onboarding:** "I'm a student" (name, grade, optional family code) or "I'm a parent" (creates the family and shows the code). A kid who skipped the code links later on the Family page.
- [x] **B3. Data model and rules:** `owner_user_id` + `member_user_ids[]` on profiles (one array instead of a separate guardian list, so one rule and one query cover both), plus `users`, `families` and `family_codes`, all server-written. Legacy parent-owned profiles are migrated automatically on first load. Verified with 21 rule checks and the API error paths.
- [x] **B4. Parent view:** `/dashboard/family` shows the code (copy and regenerate) and, per kid, XP, streak, quizzes in the last 7 and 30 days, average score, weak topics and recent quizzes.
- [ ] **B5. Later:** a second guardian joining a family, leaving or switching families, and removing a linked kid.

**Done when** each kid registers from their own device without help, and the parent account sees both kids' progress. _Built and tested on the Mac; the real-device check waits for the home host (A3b)._

## Phase C: Curriculum-first learning (2–3 weekends)

This is the core of what the kids will use day to day.

- [ ] **C1. A data-driven grade catalog.** Turn `lib/curriculum.ts` into a catalog of board → grade → subject → chapter → subtopics, with stable IDs. Derive `Grade` and `DEFAULT_SUBJECTS` from it instead of a hardcoded union, so adding a grade means adding data, not changing code.
- [ ] **C2. Pre-extracted chapter content.** A one-off script (`scripts/build-curriculum-content.ts`) generates a short study summary, flashcards and a question bank of about 20 questions for every chapter. It stores them in a shared, read-only `curriculum_content` collection, marked `reviewed: false` until a parent spot-checks them. Kids open a chapter and can learn or quiz immediately, with no upload and no wait for the AI.
- [ ] **C3. Deep dive (optional).** From any chapter, a kid can go deeper in three ways: pick a subtopic, type a topic name, or upload a photo of a book page or worksheet. The result is a study material attached to that chapter, so it shows up next time. This reuses the existing `/api/ocr` and `/api/generate-*` routes, now scoped by chapter.
- [ ] **C4. History and redo.** Store every attempt with the answer to each question, not just a score. A history page lists attempts by subject and chapter. Three ways to repeat: **redo the same quiz**, **retry only the wrong answers**, or **new questions on the same chapter**. Each chapter gets a mastery level (new → practising → strong) on its card.
- [ ] **C5. Weak-topic practice.** Bring missed questions back after 1, 3 and 7 days in a daily "Practice" card.
- [ ] **C6. Installable on phones.** Check the manifest and iOS home-screen meta tags so Add to Home Screen gives a proper full-screen app. (Offline review needs a service worker, which needs HTTPS, so it waits for the Phase E Tailscale item.) Write Add to Home Screen instructions on `/help` for iOS Safari and Android Chrome.
- [ ] **C7. Per-account daily limits** on the AI routes, to protect the home host's Ollama.

**Done when** a kid can pick any chapter and quiz right away, come back the next day and see their history, redo or retry a quiz, and deep-dive with a photo or a typed topic.

## Phase D: Moving up a grade (before about March 2027)

- [ ] **D1. Next grades' catalog and content:** Grade 4 CBSE (NCERT) and Cambridge Lower Secondary Stage 7, the step after Primary Stage 6. Run the C2 script for both.
- [ ] **D2. "Move up a grade"** on a profile. The old grade's history stays browsable, and the new grade's subjects are seeded. Parents can trigger it too.
- [ ] **D3. A routine for each year:** a short checklist in `docs/` for adding the next grade, so this becomes a data task.

**Done when** both kids switch grades in one tap and their old progress is still there.

## Phase E: Future

Not scheduled. Revisit once Phases A–D are in daily use.

- **Bot challenger.** An AI rival pops up and challenges a kid to a timed head-to-head on a chapter they've studied. Its difficulty adapts to their mastery level, and it can replay their best previous score as a "ghost". Works for one player, so no classmates are needed.
- **Classmates and competitions.** Invite friends by code into class groups, with leaderboards per chapter and per week, and live head-to-head matches in the style of online console multiplayer (matchmaking, a lobby, real-time scores over Firestore listeners). This needs a safety design before it's built: guardian consent to join, no free-text chat (preset reactions only), and display names only.
- **Away-from-home access.** Tailscale (`tailscale serve` gives an HTTPS `*.ts.net` name), which also enables a service worker for offline mode.
- **Native apps.** Android via Capacitor sideload or Play, and iOS once an Apple Developer account ($99/yr) is worth it. Both point at the hosted URL (`docs/mobile.md`).
- **Cloud hosting.** Move from the home host to a small VM so the app works when the laptop is off (`cm-infra/docs/cloud-vm.md`).
- **More grades and boards** each year (the D3 routine), and i18n.

## Related cleanup in sibling repos

- `identity-platform/realms/library-realm.json` still has the invalid `emailTheme: keycloak.v2` that was fixed for fun-learning on 2026-08-09.
