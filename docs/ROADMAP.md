# Roadmap

Where Fun Learning goes from the current MVP. `CHANGELOG.md` records what is done; this file records what comes next and in what order. When an item ships, move it to the changelog and tick it off here.

_Last reviewed: 2026-11-29._

## Goal for the next few months

The two kids use the app for real schoolwork, from a phone or a laptop browser. They sign up themselves, and their progress persists from one session to the next. Every grade's curriculum is already loaded, so they can practise any chapter without uploading anything. Uploads, typed topics and photos are only for going deeper on a topic. Before they move up a grade (around March 2027), the next grade's content is ready and their history carries over.

## Where things stand

- The MVP works locally in Docker Desktop: Keycloak login (via `identity-platform`), kid profiles, upload and OCR, AI quizzes and flashcards (Ollama via `llm-platform`), the revision hub, and dark mode.
- **No data persists.** The Firebase emulator runs without `--import`/`--export-on-exit`, so every container restart wipes profiles and quiz history.
- **Accounts are parent-only.** One parent login owns the kid profiles (`profiles.parent_user_id`). Keycloak allows self-registration, but only with an email address as the username.
- **The curriculum is only a list of titles** (`lib/curriculum.ts`). Quizzes come only from uploaded material, and grades are a hardcoded union in `lib/db.ts`.
- The app has no tests, and the demo login is still active.

## Decisions (2026-11-29)

| Question | Decision | Consequence |
|---|---|---|
| Where data lives | **Real Firebase** (Blaze plan, budget alert, about $0 at family usage) | Data no longer depends on which laptop is running. The emulator stays for development only. |
| How kids sign up | **Username and password, plus a family code** from the parent | No email needed. Each kid owns their profile, and the parent sees their progress. |
| Mobile | **Installable web app first** (Add to Home Screen) | No app stores or signing. Native Capacitor builds come later. |
| How phones reach the app | **One home host on Tailscale** (`tailscale serve` HTTPS on a `*.ts.net` name) | Phones need one stable URL, and Keycloak accounts live in that host's Postgres. Other machines are dev machines with their own emulator stack. A cloud VM can replace the home host later. |

## Phase A: Family-ready foundation (about 1 weekend)

Nothing here is visible to the kids, but every later phase depends on it.

- [ ] **A1. Keep the repo intact across machines.** Push all work to `origin/main` with no local-only changes. Secrets move only via `cm secrets`. Add the fun-learning Firebase service-account and Tailscale settings to `cm-infra`'s secrets list.
- [ ] **A2. Real Firebase.** Enable Blaze with a $1 budget alert. Deploy `firestore.rules`, `firestore.indexes.json` and `storage.rules`, and set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` on the home host. Dev machines keep the emulator, now with `--import ./emulator-data --export-on-exit` so local test data also survives restarts.
- [ ] **A3. Home host on Tailscale.** Choose the machine. Run `tailscale serve` for the app and Keycloak, and point `NEXTAUTH_URL`, `KEYCLOAK_ISSUER` and `KC_HOSTNAME` at the `ts.net` name using a per-machine env override. Add that name to the realm's redirect URIs, and install Tailscale on the kids' devices. Keycloak's Postgres is already covered by `cm backup`.
- [ ] **A4. Remove the demo login** (`lib/auth.ts` CredentialsProvider, `lib/demoLogin.ts`, and the demo UI in `SignInCard` and `/help`). Dev machines use the Keycloak test user instead.
- [ ] **A5. A minimal safety net:** one Playwright smoke test (sign up → choose a chapter → finish a quiz → see it in history) in `ci.yml`, plus unit tests for `lib/ollama.ts` normalization and the route ownership checks.

**Done when** a phone on the tailnet opens the HTTPS URL, data survives a restart of every container, and a second laptop can `git pull` and run the dev stack.

## Phase B: Kids' own accounts (about 1 weekend)

- [ ] **B1. Realm changes** in `identity-platform/realms/fun-learning-realm.json`: username registration with email optional (`registrationEmailAsUsername: false`), a simple password policy, brute-force protection, and realm roles `learner` and `guardian`.
- [ ] **B2. First-login onboarding.** A new account picks a role. A kid enters a family code, their name, grade and avatar, which creates a profile they own. A parent creates the family and gets a code to share. Onboarding lives in the app, not as a custom Keycloak form.
- [ ] **B3. Data model and rules.** Replace `profiles.parent_user_id` with `owner_user_id` plus `guardian_user_ids[]`, and add a `families/{id}` collection with a rotating join code. `firestore.rules`, `storage.rules` and the admin-SDK ownership checks allow access to the owner or a linked guardian. Update `docs/data-model.md`.
- [ ] **B4. Parent view:** linked kids, each kid's activity over the last 7 and 30 days, weak topics, and recent attempts.

**Done when** each kid registers from their own device without help, and the parent account sees both kids' progress.

## Phase C: Curriculum-first learning (2–3 weekends)

This is the core of what the kids will use day to day.

- [ ] **C1. A data-driven grade catalog.** Turn `lib/curriculum.ts` into a catalog of board → grade → subject → chapter → subtopics, with stable IDs. Derive `Grade` and `DEFAULT_SUBJECTS` from it instead of a hardcoded union, so adding a grade means adding data, not changing code.
- [ ] **C2. Pre-extracted chapter content.** A one-off script (`scripts/build-curriculum-content.ts`) generates a short study summary, flashcards and a question bank of about 20 questions for every chapter. It stores them in a shared, read-only `curriculum_content` collection, marked `reviewed: false` until a parent spot-checks them. Kids open a chapter and can learn or quiz immediately, with no upload and no wait for the AI.
- [ ] **C3. Deep dive (optional).** From any chapter, a kid can go deeper in three ways: pick a subtopic, type a topic name, or upload a photo of a book page or worksheet. The result is a study material attached to that chapter, so it shows up next time. This reuses the existing `/api/ocr` and `/api/generate-*` routes, now scoped by chapter.
- [ ] **C4. History and redo.** Store every attempt with the answer to each question, not just a score. A history page lists attempts by subject and chapter. Three ways to repeat: **redo the same quiz**, **retry only the wrong answers**, or **new questions on the same chapter**. Each chapter gets a mastery level (new → practising → strong) on its card.
- [ ] **C5. Weak-topic practice.** Bring missed questions back after 1, 3 and 7 days in a daily "Practice" card.
- [ ] **C6. Installable on phones.** Check the manifest and iOS home-screen meta tags. Add a service worker so loaded chapters can be reviewed offline. Write Add to Home Screen instructions on `/help` for iOS Safari and Android Chrome.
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
- **Native apps.** Android via Capacitor sideload or Play, and iOS once an Apple Developer account ($99/yr) is worth it. Both point at the hosted URL (`docs/mobile.md`).
- **Cloud hosting.** Move from the home host to a small VM so the app works when the laptop is off (`cm-infra/docs/cloud-vm.md`).
- **More grades and boards** each year (the D3 routine), and i18n.

## Related cleanup in sibling repos

- `identity-platform/realms/library-realm.json` still has the invalid `emailTheme: keycloak.v2` that was fixed for fun-learning on 2026-08-09.
- `cm-infra/stack.conf`: add the dev emulator's `emulator-data/` to `backup`, and the Firebase and Tailscale settings to secrets (A1, A2).
