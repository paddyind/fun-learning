# Architecture: low-level design

How the code is put together: where it runs, how sign-in works, the two Firestore access paths, request flows and the directory map. The high-level design (diagram, deployment options, security, data residency, availability, observability, operations, cost, customer questions) is in [`solution-architecture.md`](./solution-architecture.md); visitors see a summary at `/architecture`.

## Overview

### Where it runs (2026-12-13)

```
  Kids' and parents' devices                      Mac (development)
  (any browser, Add to Home screen,               ─────────────────
   Android app = the same site)                   Browser ── localhost:3000
            │ https://<app>.vercel.app             ┌──────────▼──────────┐
  ┌─────────▼──────────┐                          │ fun-learning        │
  │ Vercel (free plan) │  same code, built         │ container (Docker)  │
  │ Next.js pages+API  │  from GitHub main         └──┬──────────┬───────┘
  └──┬──────────────┬──┘                              │          │
     │              │                       Firebase EMULATORS   Ollama
  Firebase       Firestore                  (sign-in + Firestore, (llm-platform,
  Authentication fun-learning-dev            emulator-data/)       optional AI)
  (sign-in)      (real family data,
                  free quotas)              Windows laptop (until it moves over):
                                            the older Keycloak version on the
                                            same real Firestore
```

- **One codebase, one sign-in.** Every host runs the same code; settings live in each host's environment (`.env.local`, or Vercel's settings). Sign-in is Firebase Authentication everywhere: real on Vercel, the emulator on the Mac.
- **The data is already in the cloud.** Firestore holds accounts, families, profiles, progress, tests and question banks. Vercel and the laptop read the same real database; the Mac never does (the app and scripts refuse).
- **Content pipeline.** The parent's machine turns the school's books into a content pack, Claude writes a leveled bank per chapter, `bank:check` validates it and `bank:import` stores chapters and banks per family in Firestore. Practice then runs with no AI calls (`docs/curriculum-sources.md`).
- **AI is optional.** Practice, tests and mock tests use the written banks. Photo notes and AI quizzes need an AI provider (`AI_PROVIDER`): Ollama on a home computer, Gemini with a key, or `none` (Vercel today).
- **Public pages:** `/`, `/help`, `/contact`, `/architecture` and the product tour `/demo` (sample data only; its feedback form posts to `/api/demo-feedback`). Everything under `/dashboard` needs sign-in.

### Later (other families, Release 3)

The same app, with the paid hosting option (Cloud Run with a card on file, `solution-architecture.md` §7), the parent uploading question folders in the browser, an AI gateway (free tier where safe, the family's own key for premium) and per-family usage limits. Native phone apps wrap the same hosted URL.

## Stack

- **Framework:** Next.js 14 (App Router, TypeScript, Tailwind CSS). No `src/` directory — `app/`, `lib/`, `components/` sit at repo root.
- **Sign-in:** Firebase Authentication (email/password), described in "Sign-in" below. No identity server of our own.
- **Database:** Firestore. No Cloud Storage: uploaded photos go straight to `/api/ocr` and are discarded after text extraction, which keeps the project on the free Spark plan. Dev machines use the **Firebase emulators** (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, data persisted to `emulator-data/`); everywhere else uses real Firestore.
- **AI:** Provider-switchable via `lib/ai.ts` (`AI_PROVIDER`: `ollama` default, `gemini`, or `none`) — `lib/ollama.ts` calls the sibling `../llm-platform` repo's local Ollama (no key, no per-token cost); `lib/gemini.ts` uses Google's `@google/genai`; `none` answers with a friendly "not switched on". All implement the same three functions — see "AI provider" below.
- **Hosting:** Vercel's free Hobby plan for the family (no card; personal, non-commercial use), built from GitHub `main`; `vercel.json` pins the functions to Mumbai (`bom1`). The multi-stage `Dockerfile` (`output: "standalone"`) and `docker-compose.yml` run the same app on the Mac, and on Cloud Run or any container host later.
- **PWA:** manual `public/manifest.json` + meta tags, no service worker yet (see Follow-ups in `CLAUDE.md`).
- **Observability (optional):** `GET /api/health` (liveness; `?ready=1` also checks Firestore). `docker-compose.obs.yml` joins the sibling `observability-platform` on a Docker host. See `solution-architecture.md` §13.

## Sign-in

Firebase Authentication signs people in; Firestore's security rules trust the same sign-in (`request.auth.uid`), so there is one identity system and no bridge.

```
Sign-in page (components/SignInCard.tsx)
  username "harsha"  →  hidden address harsha@users.fun-learning.app   (lib/login.ts)
  parent may type a real email instead (lets them reset their own password)
  → Firebase signInWithEmailAndPassword / createUserWithEmailAndPassword (browser)
  → POST /api/session {idToken}  →  Admin SDK createSessionCookie  →  httpOnly "__session" cookie, 14 days
  → browser Firestore calls carry the Firebase sign-in      → firestore.rules check request.auth.uid
  → API routes and server pages read the cookie (lib/session.ts getSession → verifySessionCookie)
  → middleware.ts sends signed-out visitors from /dashboard to /
```

- **Kids have no email.** A username becomes an address on a domain the app never mails (`LOGIN_DOMAIN` in `lib/login.ts`). Usernames are 3–30 letters, numbers, dots, dashes or underscores, case-insensitive.
- **Staying signed in.** Firebase keeps the browser signed in and refreshes its token hourly; `components/AuthProvider.tsx` posts each new token to `/api/session`, so the cookie stays fresh. "Authenticated" means both are ready.
- **Recovery without email.** A parent sees each kid's username on the Family page and can set a new password, change the username, or make a first login for a profile they added (`setKidLogin` in `lib/family-server.ts`, Admin SDK). Parents who signed up with an email can use "Forgot password?".
- **Same ids as before.** Accounts made in the Keycloak era (until 2026-12-13) keep their user id: `npm run -s accounts -- --set "<id>=<username>:<password>"` gives each one a Firebase login with that id, so families, profiles and progress need no change. The old custom-token bridge had already created Firebase users with those ids (no email); the script adds the username and password.
- **Roles live in the database** (`users.role`: guardian or learner), not in the sign-in system.

### Before 2026-12-13: Keycloak

Sign-in used to go through Keycloak (the shared `identity-platform` repo) with NextAuth, and a custom-token bridge (`/api/firebase-token`, `FirebaseAuthBridge`) signed the browser in to Firebase with the Keycloak user id. It needed an identity server and database on every host, plus a public/internal address split that broke whenever the host's address changed. It was retired for the family cloud (ROADMAP, Release 1.5). The design is in git history before commit "Firebase sign-in everywhere" and in `CHANGELOG.md`; identity-platform's `docs/ONBOARDING.md` keeps the server-rendered OIDC pattern for other apps.

## Emulators vs. real Firebase

On dev machines, Firestore **and Auth** run as local emulators (`Dockerfile.emulator`, the `firebase-emulator` compose service, config in `firebase.json`), so development never touches the family's real data. The emulator imports `emulator-data/export` on start and exports back on stop (`--export-on-exit`; `stop_grace_period: 60s`), so dev data, sign-in accounts included, survives restarts.

Auth must be emulated alongside Firestore: emulated Firestore only trusts its own Auth emulator, so a real sign-in would look signed out to it and every rule would deny.

The emulators are reached at different hostnames depending on where the code runs:

```
Server (inside the app's container)     → firebase-emulator:8080 / :9099   (compose service name;
                                           FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST)
Browser                                  → <the host the page came from>:8080 / :9099
                                           (localhost on the Mac; the Mac's IP from a tablet)
```

`lib/firebase.ts` (client SDK) and `lib/firebase-admin.ts` (Admin SDK) pick these; when not emulating, `lib/firebase-admin.ts` clears both emulator variables so a leftover value can't redirect real traffic.

Using real Firestore requires deploying `firestore.rules`/`firestore.indexes.json` whenever they change (`npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev`) and enabling **Email/Password** once under Authentication → Sign-in method.

## AI provider

The actual inference engine lives in a sibling repo, **`../llm-platform`** (a shared, local Ollama deployment — start it with `cd ../llm-platform && docker compose up -d`), not bundled into this app. `lib/ai.ts` is a thin facade dispatching to whichever provider `AI_PROVIDER` selects:

- **`ollama`** (default) — `lib/ollama.ts` calls llm-platform's Ollama over its OpenAI-compatible `/v1/chat/completions` endpoint via plain `fetch` (no SDK dependency). Reaches it at `OLLAMA_URL`, which differs inside and outside Docker: `http://localhost:3610` for `npm run dev`, `http://host.docker.internal:3610` when this app runs inside Docker (set via `docker-compose.yml`'s `environment:` block). No API key, no per-token cost — the tradeoff is CPU-only inference (Docker Desktop on Mac has no GPU/Metal passthrough to containers), so responses are slower than a cloud API. See `../llm-platform/docs/ARCHITECTURE.md` for why a single multimodal model (`gemma3:4b`) was chosen over separate OCR/text models.
- **`gemini`** — `lib/gemini.ts` (Google's `@google/genai`), the original provider, still fully supported. Requires a real `GEMINI_API_KEY`; its client is a lazy singleton (`getClient()`) specifically so importing this module doesn't throw when the key is unset and `AI_PROVIDER=ollama` — the same "don't crash at import time" reasoning as `lib/firebase-admin.ts`'s lazy singletons below.

Both providers implement identical signatures (`extractStudyMaterial`, `generateQuizQuestions`, `generateFlashcards`) — route handlers only ever import from `lib/ai.ts`, never `lib/ollama.ts`/`lib/gemini.ts` directly, so switching providers is a one-env-var change with no code change.

## Two Firestore access paths — client SDK (rule-enforced) vs admin SDK (bypasses rules)

- **`lib/db.ts`** — client Firestore SDK. Used from client components (`ProfileProvider`, quiz page, etc.) once Firebase sign-in is ready (`components/AuthProvider.tsx`). Every read/write here is checked against `firestore.rules`.
- **`lib/firebase-admin.ts`**'s `getAdminDb()` — server-only, used inside route handlers (`/api/ocr`, `/api/generate-quiz`, `/api/generate-flashcards`) that need to read/write Firestore as part of a trusted server-side operation (e.g. writing the `study_materials` doc right after an AI extraction). **This bypasses Firestore rules entirely**, so every route using it manually re-checks `canAccessProfile(profile, session.user.id)` (`lib/profileAccess.ts`, the server mirror of the rules' `member_user_ids` check) before doing anything — see the top of `app/api/ocr/route.ts` for the pattern. Don't add a new admin-SDK route without that check.

`getAdminAuth()`/`getAdminDb()` are lazy (initialize on first call, not at module import) specifically because Next.js imports every route handler module during `next build`'s page-data-collection phase — eager initialization would parse the service-account key at build time and crash the build whenever a real key isn't available yet (a fresh checkout, or a Docker image built before secrets are provisioned).

**The admin SDK doesn't automatically follow `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`** — the client SDK's `connectFirestoreEmulator(db, host, port)` (`lib/firebase.ts`) has no admin-SDK equivalent; the Admin SDK only routes to the emulator if the `FIRESTORE_EMULATOR_HOST` env var is set *before* `getFirestore()` is first called. `getAdminApp()` sets it explicitly when emulating, using `serverEnv.firestoreEmulatorHost` (same explicit host-override pattern as `OLLAMA_URL` — a sensible `localhost:8080` default, overridden to `firebase-emulator:8080` in `docker-compose.yml`). Forgetting this makes every admin-SDK profile lookup silently query real Firestore instead of the emulator — surfaces as a 403 Forbidden on `/api/ocr`/`/api/generate-quiz`, not an obvious "wrong database" error, since the code's own logic (the membership check) is correct — it's just looking at an empty database.

## Request flow: photo upload → OCR → study material

```
app/dashboard/upload/page.tsx (client)
  1. compress image client-side (lib/image.ts, canvas downscale ~1600px)
  2. POST /api/ocr as multipart/form-data { subject_id, profile_id, title, volume_tag, image }
       ↓
app/api/ocr/route.ts (server)
  3. verify session + profile ownership via getAdminDb()
  4. check the upload is an image ≤ 8 MB, base64-encode it
  5. call lib/ai.ts → extractStudyMaterial()
  6. write study_materials doc (extracted text only) via getAdminDb()
  7. return extracted text to the client
```

The photo is never stored — only the extracted text. That avoids Cloud Storage (and the Blaze plan) entirely; the trade-off is that the original photo can't be viewed later. Materials created before 2026-11-29 may still have an `image_url` pointing at the emulator's old Storage.

## Request flow: quiz generation

```
app/dashboard/quiz/page.tsx (client)
  1. POST /api/generate-quiz { subject_id, profile_id, material_id? }
       ↓
app/api/generate-quiz/route.ts (server)
  2. verify session + profile ownership
  3. fetch the relevant study_materials doc (or most recent one for the subject)
  4. lib/gemini.ts → generateQuizQuestions() — grade-tailored prompt, structured JSON output
  5. return questions to the client (NOT persisted — ephemeral, regenerated per attempt)
       ↓ (client-side, after all 5 answered)
  6. lib/db.ts → createQuizResult() + addProfileXp() + setProfileStreak()
     (client SDK, rule-enforced — by this point it's a simple authenticated write)
```

## Directory map

```
app/
  page.tsx                    landing (public)
  help/, contact/              public info pages
  demo/                        public product tour + feedback form (content in lib/demo.ts)
  dashboard/                   auth-guarded (middleware.ts matcher: /dashboard/:path*)
    page.tsx                   subject grid
    upload/, quiz/, revision/  feature pages
  api/
    session/                   Firebase ID token -> session cookie (POST), sign out (DELETE)
    family/                    code, join, kids/[id] (rename, remove, give to login, set login), logins
    content/                   Books: what's in the books folder, Import (home computers only)
    ocr/, generate-quiz/, generate-flashcards/   AI-backed routes (admin SDK)
    demo-feedback/             public, rate-limited; writes demo_feedback (admin SDK)
    health/                    liveness / readiness for probes (public, no data)
  architecture/                public "How it's built": HLD diagram + customer questions
lib/
  env.ts            client-safe env (NEXT_PUBLIC_* only)
  server-env.ts      server secrets, guarded with `import "server-only"`
  firebase.ts         client SDK init (db, auth)
  firebase-admin.ts   admin SDK init, lazy (getAdminAuth, getAdminDb)
  login.ts             username -> sign-in address, and back (unit-tested)
  session.ts           server session from the "__session" cookie (getSession)
  family-server.ts     families, codes, roles, kid fixes and logins (Admin SDK only)
  db.ts                 Firestore CRUD (client SDK) + collection types
  curriculum.ts          static Grade 3 CBSE / Grade 6 IGCSE topic reference data
  ai.ts                  AI provider facade (ollama.ts, gemini.ts, or off with AI_PROVIDER=none)
  ollama.ts               local llm-platform provider (default)
  gemini.ts                Google Gemini provider (AI_PROVIDER=gemini)
  useActiveProfile.ts    profile context/hook
  demo.ts                 product-tour content (phases, scenes, planned items); updated each phase
  demoFeedback.ts          pure validation of tour feedback (unit-tested)
components/           see CLAUDE.md's design-system section for styling conventions
  demo/                    tour player, mock screens, feedback form
scripts/
  curriculum/            content pack → banks → Firestore (docs/curriculum-sources.md)
  content/               Books: export dated question folders, import the newest
  data/                  accounts (Firebase logins), family:check, progress:move, backup and restore
  feedback/              list-feedback.mjs: tour feedback as Markdown for the roadmap
  demo/                  record-tour.mjs: records the tour video (docs/demo.md)
  architecture/          build-hld.py: regenerates public/architecture/hld.svg
```

## PWA / theming

- `darkMode: "class"` in `tailwind.config.ts`; theme tokens are CSS custom properties (`--background`, `--foreground`, `--surface`, `--surface-muted`, `--muted`, `--line`, `--line-strong`) defined in `app/globals.css` for `:root` and `.dark`.
- A synchronous inline script in `app/layout.tsx` sets the `dark` class on `<html>` before first paint (reads `localStorage.theme`, falls back to `prefers-color-scheme`) — this avoids a flash of the wrong theme.
- `components/ThemeToggle.tsx` flips the class and persists the choice.

## The parent/profile model — and what's explicitly not built yet

Since 2026-11-29, **kids have their own logins**. Every account picks a role on first sign-in (`components/OnboardingModal.tsx` → `/api/onboarding`):

- **Student (learner):** username + password (Firebase sign-in, no email needed), then name, grade and an optional **family code**. The server creates their `users` doc and their one profile. A learner never sees a profile picker.
- **Parent (guardian):** gets a family and a join code to share, a **Family page** (`/dashboard/family`) with the code and each kid's progress, and the profile picker for opening a kid's dashboard. A guardian can still add a **managed** profile for a kid with no login (the pre-2026-11-29 model).

Roles live in Firestore (`users.role`), not in the sign-in system: they only gate UI, while data access is decided entirely by `profiles.member_user_ids`. Users, families and codes are written only server-side (`lib/family-server.ts`), so a kid can't promote themselves or add themselves to another family's data. A join code can only make the **joiner's** data visible to that family's guardians, never the reverse — see the comment at the top of `lib/family-server.ts`.

On the Family page a parent can rename a kid, remove one added by mistake, give a profile (with its progress) to a kid's own login, and set a kid's username and password. Not built yet: a second guardian joining an existing family, and leaving or switching families.

## What's deliberately out of scope (see `CLAUDE.md` for the full list)

Offline PWA caching, real Capacitor native builds (scaffolding only — see `docs/mobile.md` and ROADMAP Phase M), a parent-facing analytics dashboard, rate limiting on the AI routes, i18n, end-to-end tests (only unit tests so far), more than one guardian per family.
