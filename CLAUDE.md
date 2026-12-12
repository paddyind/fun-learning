# Fun Learning

Gamified, cross-platform learning app for kids in Grade 3 (CBSE) and Grade 6 (IGCSE). Kids sign up with their own username (no email) and link to a parent with a family code; parents follow progress on the Family page. Kids upload textbook photos that get OCR'd into study material, take AI-generated grade-tailored quizzes, and review strong/weak topics before exams.

This file is for whoever/whatever edits the code next. The high-level design (tiers, security, residency, availability, observability, cost) is `docs/solution-architecture.md`. For setup steps, architecture deep-dives, the data model, CI/CD, mobile, and end-user docs, see [`docs/`](./docs/README.md) — keep both in sync when either changes.

## Stack

- **Framework:** Next.js 14 (App Router, TypeScript, Tailwind CSS), no `src/` directory — paths are `app/`, `lib/`, `components/` at root.
- **Auth:** NextAuth.js v4 with the Keycloak OIDC provider (`lib/auth.ts`). Route protection via `middleware.ts` (matcher `/dashboard/:path*`). **Keycloak itself is not part of this repo** — it's owned by the sibling `identity-platform` project (a shared multi-app Keycloak deployment), started separately (`cd ../identity-platform && docker compose up -d`). fun-learning's realm/client/test-user are already defined there (`realms/fun-learning-realm.json`, test user `parent1@example.com`/`parent12345`). See `docs/architecture.md` → "Keycloak lives outside this repo" for the endpoint-splitting fix (`lib/auth.ts`: public `issuer`/`authorization` vs internal `token`/`userinfo`/`jwks_endpoint`) that makes browser + server reach it correctly.
- **Database:** Firestore. **No Cloud Storage** — photos go straight to `/api/ocr` as multipart and only the extracted text is kept in Firestore, so the project stays on the free Spark plan; don't reintroduce Storage without deciding on Blaze. On a computer with a books folder, the photo and text are also kept on local disk as `Kids pages/<kid>/<date time> - …` (`lib/books.ts`). Question banks reach the home computer as dated folders the parent moves by hand (`npm run books:export` on the Mac, Family → **Books** → Import; ROADMAP P8a): no cloud account, OAuth or sync service, by the family's choice. The app authenticates via Keycloak, not Firebase Auth, so a **custom-token bridge** (`app/api/firebase-token`, `components/FirebaseAuthBridge.tsx`) exchanges the NextAuth session for a Firebase custom token on sign-in, keyed on the Keycloak user id. This is what lets Firestore security rules enforce per-family ownership via `request.auth.uid`. Never bypass this — don't add client Firestore calls before the bridge has run. **Two environments:** dev machines (the Mac) emulate Firestore + Auth (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, `Dockerfile.emulator`; data persisted to gitignored `emulator-data/` via import/export-on-exit); the **home host** (Windows laptop the family uses) runs real Firestore `fun-learning-dev` and serves phones on the LAN — see `docs/home-host.md`. Never point a dev machine at real Firestore. Auth must be emulated alongside Firestore, not left real: a real Auth ID token is meaningless to emulated Firestore (different user stores), so `request.auth` comes back null and every rule denies — see `docs/architecture.md` → "Emulators vs. real Firebase". See `lib/firebase.ts` for the dual-hostname emulator connection (server container vs. browser) and `docs/setup-guide.md` for the full explanation.
- **AI:** Provider-switchable via `AI_PROVIDER` (`lib/ai.ts` facade, default `ollama`) — local-first, no cloud API key needed by default. `lib/ollama.ts` calls the sibling `../llm-platform` repo's Ollama service (`OLLAMA_URL`, default `http://localhost:3610`; Docker Compose overrides it to `http://host.docker.internal:3610`), same "owned by a sibling repo, this app just consumes it" pattern as Keycloak. `lib/gemini.ts` (Google's `@google/genai`, not the deprecated `@google/generative-ai`) is the alternate provider (`AI_PROVIDER=gemini`, needs a real `GEMINI_API_KEY`). Both implement the same three functions (`extractStudyMaterial`, `generateQuizQuestions`, `generateFlashcards`) — never call either module directly from a route handler, always import from `lib/ai.ts`. Model id is env-configurable either way (`OLLAMA_MODEL`/`GEMINI_MODEL`) — never hardcode one, availability changes.
- **Icons:** `lucide-react`. **Confetti:** `canvas-confetti`, fired only on correct quiz answers/milestones.
- **PWA:** manual `public/manifest.json` + meta tags in `app/layout.tsx`, no service worker/offline caching yet (see Follow-ups below).

## Env / secrets architecture

Two separate files — **do not merge them**:
- `lib/env.ts` — client-safe (`NEXT_PUBLIC_*` only). Safe to import from client or server code.
- `lib/server-env.ts` — server secrets (Keycloak, NextAuth, Firebase Admin, Gemini). Guarded with `import "server-only"` so an accidental import from a client component fails the build instead of silently shipping secrets or crashing at runtime with `undefined`.

Route handlers needing Firestore writes that a browser couldn't make directly (OCR extraction, quiz/flashcard generation) use `lib/firebase-admin.ts`'s `getAdminDb()`, which **bypasses Firestore Security Rules**. Every such route must manually verify the requester owns the `profile_id` it's operating on (fetch the profile doc, `canAccessProfile(profile, session.user.id)` from `lib/profileAccess.ts`) before doing anything — see `app/api/ocr/route.ts` for the pattern. `getAdminAuth()`/`getAdminDb()` are lazy (initialize on first call) on purpose — see the comment in `lib/firebase-admin.ts`.

Client-side Firestore calls (`lib/db.ts`, used from components) go through the regular client SDK and are enforced by `firestore.rules`.

**Access model:** a profile is usable by everyone in its `member_user_ids` (owner + family guardians). `users`, `families` and `family_codes` are written **only** by server routes (`lib/family-server.ts`); never add client writes to them, and never let a client update `member_user_ids`/`owner_user_id`. Roles (`users.role`: guardian/learner) only gate UI. See `docs/architecture.md` → "The parent/profile model".

## Code standards

- Server-only modules (`lib/server-env.ts`, `lib/auth.ts`, `lib/gemini.ts`, `lib/firebase-admin.ts`) start with `import "server-only";`. Add this to any new file that touches a secret.
- Client components are marked `"use client"` at the top; keep them as thin as reasonable — data fetching/mutation logic belongs in `lib/db.ts` or a route handler, not scattered inline.
- Any page using `useSearchParams` must wrap its content in a `<Suspense>` boundary (see `app/dashboard/upload/page.tsx`, `app/dashboard/quiz/page.tsx`, `app/dashboard/revision/page.tsx` for the pattern) or `next build` fails.
- Firestore collections and their shapes are defined once in `lib/db.ts` (`Profile`, `Subject`, `StudyMaterial`, `QuizResult`, `CurriculumChapter`, `CurriculumBank`, `ChapterProgress`) — reuse those types rather than inlining Firestore doc shapes elsewhere.
- Run `npx tsc --noEmit` after non-trivial changes, and `npm test` (Node's built-in runner, `tests/*.test.mjs`). Unit tests cover `scripts/content/pack.mjs`, `lib/adaptive.ts`, `lib/demoFeedback.ts`, `lib/mock.ts`, `lib/portions.ts`, `lib/quizNormalize.ts` and `lib/profileAccess.ts`; keep tested modules free of runtime imports (type imports are fine) so Node can run them directly. `npm run test:smoke` is the end-to-end check against the running dev stack (sign up → practise → My history; cleans up after itself); the Mac's deploy workflow runs it after each rebuild.

## Child-friendly design system

- **Palette (Tailwind tokens in `tailwind.config.ts`):** `brand` (#6366f1, indigo — primary, matches PWA theme color), `xp` (#22c55e, green), `streak` (#f97316, orange), `encourage` (#ec4899, pink). Use the tokens, not raw hex.
- **Type:** `font-heading` (Baloo 2 — rounded, playful, for headings/buttons) and `font-body` (Inter — for body/quiz text where legibility matters more than personality).
- **Tap targets:** minimum 44px, but 56–64px for primary buttons/cards — assume small fingers and touchscreens. ≥8px spacing between adjacent tap targets to avoid mis-taps during quizzes.
- **Motion:** `canvas-confetti` fires only on correct quiz answers and milestones, never on plain navigation. Respect `prefers-reduced-motion` (see `components/QuizQuestionCard.tsx`'s `fireConfetti`). Transitions 150–300ms, `ease-out`.
- **Copy tone:** encouraging, specific, never punitive — "Almost! Here's the trick:" not "Incorrect." Grade 3 copy: short sentences, high energy, icon-driven (lucide, not raw emoji). Grade 6 copy: matter-of-fact, conceptual, per the spec's "structured thinking" framing.

## Known follow-ups (intentionally out of MVP scope)

- The phased plan lives in `docs/ROADMAP.md` — check it before starting new work. Current priority is Phase P (assessment prep). Items further below are the older, unscheduled list.
- **Health and observability:** `GET /api/health` is public and must never return data or error details (`?ready=1` does one Firestore read and one Keycloak call, so don't probe it often against real Firestore). `docker-compose.obs.yml` is optional; the app must run the same without it.
- **Dev test accounts** (identity-platform realm, listed on `/help` only when emulating): `parent1@example.com`/`parent12345`, `e2ekid1795917279`/`kiddo12345` (Grade 3), `e2ekid21795917664`/`sunny12345` (Grade 6), one family.
- **Each phase ends with an updated product tour** (`/demo`, content in `lib/demo.ts`, video in `docs/demo/`), a refreshed architecture diagram (`scripts/architecture/build-hld.py` → `public/architecture/hld.svg`, statuses in step with ROADMAP) and a feedback triage into ROADMAP's "Feedback to discuss" — see `docs/demo.md`. The tour shows sample data only; feedback (`demo_feedback`) may hold names/contacts and never goes into git.
- **School-book data never enters git.** Content packs, extracted text and question banks live in `CURRICULUM_DIR` outside the repo; source adapters (e.g. the personal `lighthouse-curriculum` skill) and portal sessions aren't part of this repo either. See `docs/curriculum-sources.md`.
- Offline PWA caching / service worker (manifest-only installability today).
- Capacitor is scaffolded (`android/`, `ios/`, `capacitor.config.ts`) as a thin WebView wrapper pointed at a deployed URL — not a static export (the app has API routes/middleware/SSR). No code signing configured, mobile builds are manual-trigger-only in CI. See `docs/mobile.md`.
- Rate-limiting on the AI-backed routes (`/api/ocr`, `/api/generate-quiz`, `/api/generate-flashcards`) — currently uncapped per profile per day.
- Parent-facing analytics dashboard (the revision hub is kid/topic-facing only).
- i18n, broader automated tests (page-level UI tests beyond the one smoke test).

## Local setup

Full walkthrough with exact console steps: [`docs/setup-guide.md`](./docs/setup-guide.md). Short version:

1. `npm install`
2. Fill in `.env.local` — Firebase (client config + service account, for real Auth) is required for the app to actually *work*. AI features need the sibling `../llm-platform` repo running (`docker compose up -d`, see its README) — no API key needed, that's the default (`AI_PROVIDER=ollama`); set `AI_PROVIDER=gemini` and a real `GEMINI_API_KEY` instead if you'd rather use Google's API. For Keycloak, either start the sibling `identity-platform` repo (`cd ../identity-platform && docker compose up -d`) — its `KEYCLOAK_*` values already match `.env.local` (test user `parent1@example.com`/`parent12345`) .
3. Firestore + Auth are emulated on dev machines (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`) — no rules deployment needed for local testing, `docker compose up` starts the emulator too (not Keycloak — that's identity-platform's job). Deploy `firestore.rules`/`firestore.indexes.json` for real (`npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev`) whenever they change, since the home host uses real Firestore.
4. `npm run dev`, or `docker compose --env-file .env.local up -d --build` (see `docs/ci-cd.md` for the automated version of this on push).
