# Architecture: low-level design

How the code is put together: the hosts, the identity chain, the two Firestore access paths, request flows and the directory map. The high-level design (diagram, deployment tiers, security, data residency, availability, observability, operations, cost, customer questions) is in [`solution-architecture.md`](./solution-architecture.md); visitors see a summary at `/architecture`.

## Overview

### Today (one family)

```
  Mac (development, first try-outs)              Windows laptop = home host (family use)
  ────────────────────────────────────           ────────────────────────────────────────
  Browser ── localhost:3000                       Phones / tablets / laptops on home Wi-Fi
              │                                               │  http://<home-host>:3000
  ┌───────────▼─────────────┐                     ┌───────────▼─────────────┐
  │ fun-learning container  │                     │ fun-learning container  │
  │ Next.js: pages, API,    │                     │ (same image, pulled     │
  │ /demo tour + feedback   │                     │  from git)              │
  └──┬─────────┬────────┬───┘                     └──┬─────────┬────────┬───┘
     │         │        │                            │         │        │
  Keycloak   Ollama   Firestore EMULATOR          Keycloak   Ollama   REAL Firestore
  (identity- (llm-    (emulator-data/,            (identity- (llm-    fun-learning-dev
  platform)  platform) never real data)            platform)  platform) (Spark, free)
     ▲                    ▲                                              ▲
     │  CURRICULUM_DIR ───┘ bank:check / bank:import          bank:import --real
     │  (~/Documents/Lighthouse Curriculum, outside git;  ── copied over ──┘
     │   books, page text, question banks)
```

- **One codebase, two environments.** Code moves by `git push` / `git pull`; machine-specific settings live in each `.env.local`. The Mac can never write to real Firestore (the app and scripts refuse).
- **Content pipeline.** The parent's machine turns the school's books into a content pack, Claude writes a leveled bank per chapter, `bank:check` validates it and `bank:import` stores chapters and banks per family in Firestore. Quizzes then run with no AI calls (`docs/curriculum-sources.md`).
- **Identity.** Keycloak signs people in; the app swaps the session for a Firebase custom token so Firestore rules can check family membership ("The identity chain" below).
- **Public pages:** `/`, `/help`, `/contact` and the product tour `/demo` (sample data only; its feedback form posts to `/api/demo-feedback`, stored in `demo_feedback`, readable only by scripts). Everything under `/dashboard` needs sign-in.

### Target (other families, Phase F)

```
  Family's devices ──HTTPS──▶ hosted app (cloud VM or similar, F8)
                                 │
          ┌──────────────────────┼─────────────────────────┐
          ▼                      ▼                         ▼
  Firestore (accounts,     AI gateway (F1): included   Family's own Google Drive
  progress, tests,         credits or the family's     (books, banks; read via the
  feedback, per family)    own AI account; usage       file picker, drive.file)
                           metered per family
```

Data placement and cost notes are in `docs/ROADMAP.md` (Phase F, F0). Native phone apps (Phase M) wrap the same hosted URL. The full target, with deployment tiers and non-functional design, is in `solution-architecture.md` §7.

## Stack

- **Framework:** Next.js 14 (App Router, TypeScript, Tailwind CSS). No `src/` directory — `app/`, `lib/`, `components/` sit at repo root.
- **Auth:** NextAuth.js v4 with one provider, `KeycloakProvider` (OIDC). Keycloak itself is **not part of this repo** — it's owned by the sibling `identity-platform` project, started separately — see "Keycloak lives outside this repo" below. (A fixed-credential demo provider existed until 2026-11-29 and was removed before family use.) "Create an account" sends the browser to Keycloak's `/registrations` endpoint — see `components/SignInCard.tsx`.
- **Database:** Firestore. No Cloud Storage: uploaded photos are sent straight to `/api/ocr` and discarded after text extraction, which keeps the project on the free Spark plan (Storage needs Blaze). Dev machines use the **Firebase emulator** (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, data persisted to `emulator-data/`); the home host uses real Firestore — see "Emulators vs. real Firebase" below and `docs/home-host.md`.
- **AI:** Provider-switchable via `lib/ai.ts` (`AI_PROVIDER`, default `ollama`) — `lib/ollama.ts` calls the sibling `../llm-platform` repo's local Ollama service by default (no API key, no per-token cost); `lib/gemini.ts` (Google's `@google/genai`) is the alternate provider. Both implement the same three functions: OCR extraction (`extractStudyMaterial`), quiz generation (`generateQuizQuestions`), flashcard generation (`generateFlashcards`) — see "AI provider" below.
- **PWA:** manual `public/manifest.json` + meta tags, no service worker yet (see Follow-ups in `CLAUDE.md`).
- **Containerization:** multi-stage `Dockerfile` producing a Next.js `output: "standalone"` image, orchestrated locally via `docker-compose.yml`.
- **Observability (optional):** `GET /api/health` (liveness; `?ready=1` also checks Firestore and Keycloak). `docker-compose.obs.yml` joins the sibling `observability-platform`'s `obs_net` so its blackbox probe reaches `http://fun-learning:3000/api/health`; Promtail collects the container's logs either way. See `solution-architecture.md` §13.

## The identity chain (why two auth systems talk to each other)

The app authenticates users via **Keycloak** (a NextAuth provider), but Firestore Security Rules only trust `request.auth`, which is populated by **Firebase Auth** — a completely different identity system that knows nothing about NextAuth or Keycloak.

The bridge:

```
Keycloak login
  → NextAuth session (session.user.id = Keycloak "sub")
  → client calls GET /api/firebase-token
  → server (lib/firebase-admin.ts, using the service account) mints a Firebase custom token
    via adminAuth.createCustomToken(session.user.id)
  → client calls signInWithCustomToken(auth, token)     [components/FirebaseAuthBridge.tsx]
  → now request.auth.uid in Firestore === session.user.id, which firestore.rules looks for in profiles.member_user_ids
```

This is why `FIREBASE_ADMIN_*` env vars exist even though the app "just" uses Keycloak for login — without them, Firestore rules have no way to verify who's asking.

Note this bridge still runs, and still matters, when Firestore/Auth are emulated (see below) — the custom token is still minted with a real service account either way, so `request.auth.uid` gets populated the same way regardless.

## Emulators vs. real Firebase

On dev machines, Firestore **and Auth** run as local emulators (`Dockerfile.emulator`, a `docker-compose.yml` service named `firebase-emulator`, config in `firebase.json`), so development never touches the family's real data. The emulator imports `emulator-data/export` on start and exports back on stop (`--export-on-exit`; `stop_grace_period: 60s` gives it time), so dev data survives restarts too. The home host sets `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` and uses real Firestore in `fun-learning-dev` (`docs/home-host.md`).

Auth is emulated too, and this is load-bearing, not optional: the Firebase Auth *emulator* and real Firebase Auth are two independent user stores. A real Auth ID token is meaningless to an emulated Firestore/Storage instance — every request looks unauthenticated (`request.auth == null`), and every rule that checks `request.auth.uid` denies it, surfacing as a permanent "Firestore denied this request" error even though sign-in itself succeeded. (An earlier version of this setup emulated only Firestore/Storage and kept Auth real "since Auth alone doesn't require Blaze" — that reasoning was correct but incomplete; it missed that Firestore/Storage rules only trust tokens from *their own* Auth instance. Fixed 2026-08-09, see `docs/CHANGELOG.md`.) The Auth emulator doesn't verify a custom token's signature (it's a local dev tool, not production infra), so the real service-account-signed tokens `/api/firebase-token` mints work against it unmodified — no dev-only code path needed.

`lib/firebase.ts` connects to the emulators conditionally (`env.useFirebaseEmulators`, from `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`) and — the same class of problem local Keycloak has (see below) — the emulator container is reachable at a **different hostname depending on where the code executes**:

```
Server-side (inside the app's own Docker container) → firebase-emulator:8080 / :9099
                                                         (docker-compose service name)
Client-side (the user's browser, outside any container) → localhost:8080 / :9099
                                                         (published container ports)
```

`lib/firebase.ts` picks between these via `typeof window === "undefined"`. If Firestore calls start failing specifically when made from a Server Component (they aren't today — all Firestore client-SDK calls happen from `"use client"` components' `useEffect` hooks, i.e. browser-only), that hostname split is the first thing to check.

Using real Firestore (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false`) requires deploying `firestore.rules`/`firestore.indexes.json` — see `docs/home-host.md` step 1.

## Keycloak lives outside this repo (and the dual-hostname problem, solved via endpoint-splitting)

**fun-learning does not run Keycloak.** Identity/auth infrastructure is owned by a sibling project, **`identity-platform`** (`../identity-platform`) — a shared Keycloak deployment meant for multiple apps in this workspace, not fun-learning-specific. `identity-platform/realms/fun-learning-realm.json` defines this app's realm (`fun-learning`), a single client (`fun-learning-app`), and test users: `parent1@example.com`/`parent12345` (parent), `e2ekid1795917279`/`kiddo12345` (Grade 3 kid) and `e2ekid21795917664`/`sunny12345` (Grade 6 kid). They're listed on `/help` on dev machines only. The realm doesn't allow renaming usernames, hence the generated-looking kid names. Start it with `cd ../identity-platform && docker compose up -d`; see `docs/setup-guide.md` §3 for the full picture and identity-platform's own `docs/ONBOARDING.md` for the platform's design.

fun-learning registers **one confidential client**, not identity-platform's usual `{app}-frontend`/`{app}-backend` pair — because it's a single Next.js server doing the whole OIDC exchange itself via NextAuth (never a client-side SPA + separate bearer-token-verifying backend). See identity-platform's `docs/ONBOARDING.md` § "Server-rendered app pattern (NextAuth-style)" — fun-learning is that pattern's reference example.

### The dual-hostname problem

This has the same *shape* of problem the Firebase emulator has (browser and the app's own server need to reach the same service, but naively would use different hostnames) — but it can't be solved the same way (remapping `localhost` itself), because **Keycloak embeds a hostname in the tokens it issues** (the `iss` claim). If the browser and the server reached Keycloak via two different hostnames, Keycloak would report two different issuers, and any correct OIDC client would reject the mismatch as a possible token-substitution attack — it's supposed to.

Fixed differently here: **split the OIDC endpoints themselves**, in `lib/auth.ts`'s `KeycloakProvider` config:

```
issuer            → KEYCLOAK_ISSUER (public, e.g. http://localhost:3510/realms/fun-learning)
                    used for the browser-facing authorization redirect AND for `iss` validation
authorization     → same public URL
token             → KEYCLOAK_INTERNAL_ISSUER (this app's server → Keycloak, e.g.
userinfo            http://host.docker.internal:3510/realms/fun-learning inside Docker,
jwks_endpoint       or the same as KEYCLOAK_ISSUER when running via `npm run dev`)
wellKnown         → explicitly unset (undefined)
```

NextAuth's `KeycloakProvider` defaults to a single well-known-discovery URL derived from `issuer`, and if `wellKnown` were left set, the SERVER-side discovery fetch would target the public (browser-only-reachable) host and fail inside Docker. Setting `wellKnown: undefined` disables discovery entirely, so NextAuth builds its OIDC client purely from the explicit endpoint values instead — letting `token`/`userinfo`/`jwks_endpoint` point at whichever host can actually reach them, while `issuer` stays pinned to the public value Keycloak actually stamps into every token's `iss` claim (identity-platform's Keycloak has a fixed `KC_HOSTNAME`, so `iss` never varies regardless of which URL a request used to reach it). Traced through NextAuth v4's actual source (`node_modules/next-auth/core/lib/oauth/client.js`) to confirm this behavior before relying on it — worth re-checking if next-auth is ever upgraded.

Unlike the Firebase emulator's fix (`extra_hosts: ["localhost:host-gateway"]`, remapping `localhost` for the whole container), this approach touches nothing at the Docker networking level — `host.docker.internal` is used directly, which Docker Desktop (Mac/Windows) provides natively with zero extra configuration. This also matches identity-platform's own documented convention for *any* consumer app's server-side code, not something invented just for fun-learning.

Verified end-to-end (not just discovery): a full authorization-code + PKCE login as `parent1`, followed by the server-side token exchange, a session with the real Keycloak identity, and a successful `/api/firebase-token` custom-token mint — all working through this endpoint-split setup.

Setting up *real* Keycloak (a production realm, not this local one) is a separate, later task — see `docs/setup-guide.md` §3 and identity-platform's `docs/ONBOARDING.md` § "Production cutover".

## AI provider

Same pattern as Keycloak: the actual inference engine lives in a sibling repo, **`../llm-platform`** (a shared, local Ollama deployment — start it with `cd ../llm-platform && docker compose up -d`), not bundled into this app. `lib/ai.ts` is a thin facade dispatching to whichever provider `AI_PROVIDER` selects:

- **`ollama`** (default) — `lib/ollama.ts` calls llm-platform's Ollama over its OpenAI-compatible `/v1/chat/completions` endpoint via plain `fetch` (no SDK dependency). Reaches it at `OLLAMA_URL`, which follows the same dual-hostname shape as Keycloak's `KEYCLOAK_INTERNAL_ISSUER`: `http://localhost:3610` for `npm run dev`, `http://host.docker.internal:3610` when this app runs inside Docker (set via `docker-compose.yml`'s `environment:` block, same as `KEYCLOAK_INTERNAL_ISSUER`). No API key, no per-token cost — the tradeoff is CPU-only inference (Docker Desktop on Mac has no GPU/Metal passthrough to containers), so responses are slower than a cloud API. See `../llm-platform/docs/ARCHITECTURE.md` for why a single multimodal model (`gemma3:4b`) was chosen over separate OCR/text models.
- **`gemini`** — `lib/gemini.ts` (Google's `@google/genai`), the original provider, still fully supported. Requires a real `GEMINI_API_KEY`; its client is a lazy singleton (`getClient()`) specifically so importing this module doesn't throw when the key is unset and `AI_PROVIDER=ollama` — the same "don't crash at import time" reasoning as `lib/firebase-admin.ts`'s lazy singletons below.

Both providers implement identical signatures (`extractStudyMaterial`, `generateQuizQuestions`, `generateFlashcards`) — route handlers only ever import from `lib/ai.ts`, never `lib/ollama.ts`/`lib/gemini.ts` directly, so switching providers is a one-env-var change with no code change.

## Two Firestore access paths — client SDK (rule-enforced) vs admin SDK (bypasses rules)

- **`lib/db.ts`** — client Firestore SDK. Used from client components (`ProfileProvider`, quiz page, etc.) after the custom-token bridge has completed. Every read/write here is checked against `firestore.rules`.
- **`lib/firebase-admin.ts`**'s `getAdminDb()` — server-only, used inside route handlers (`/api/ocr`, `/api/generate-quiz`, `/api/generate-flashcards`) that need to read/write Firestore as part of a trusted server-side operation (e.g. writing the `study_materials` doc right after an AI extraction). **This bypasses Firestore rules entirely**, so every route using it manually re-checks `canAccessProfile(profile, session.user.id)` (`lib/profileAccess.ts`, the server mirror of the rules' `member_user_ids` check) before doing anything — see the top of `app/api/ocr/route.ts` for the pattern. Don't add a new admin-SDK route without that check.

`getAdminAuth()`/`getAdminDb()` are lazy (initialize on first call, not at module import) specifically because Next.js imports every route handler module during `next build`'s page-data-collection phase — eager initialization would parse the service-account key at build time and crash the build whenever a real key isn't available yet (a fresh checkout, or a Docker image built before secrets are provisioned).

**The admin SDK doesn't automatically follow `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`** — the client SDK's `connectFirestoreEmulator(db, host, port)` (`lib/firebase.ts`) has no admin-SDK equivalent; the Admin SDK only routes to the emulator if the `FIRESTORE_EMULATOR_HOST` env var is set *before* `getFirestore()` is first called. `getAdminApp()` sets it explicitly when emulating, using `serverEnv.firestoreEmulatorHost` (same explicit host-override pattern as `KEYCLOAK_INTERNAL_ISSUER`/`OLLAMA_URL` — a sensible `localhost:8080` default, overridden to `firebase-emulator:8080` in `docker-compose.yml`). Forgetting this makes every admin-SDK profile lookup silently query real Firestore instead of the emulator — surfaces as a 403 Forbidden on `/api/ocr`/`/api/generate-quiz`, not an obvious "wrong database" error, since the code's own logic (the membership check) is correct — it's just looking at an empty database.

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
    auth/[...nextauth]/        NextAuth route handler
    firebase-token/            Keycloak session -> Firebase custom token
    ocr/, generate-quiz/, generate-flashcards/   AI-backed routes (admin SDK)
    demo-feedback/             public, rate-limited; writes demo_feedback (admin SDK)
    health/                    liveness / readiness for probes (public, no data)
  architecture/                public "How it's built": HLD diagram + customer questions
lib/
  env.ts            client-safe env (NEXT_PUBLIC_* only)
  server-env.ts      server secrets, guarded with `import "server-only"`
  firebase.ts         client SDK init (db, auth)
  firebase-admin.ts   admin SDK init, lazy (getAdminAuth, getAdminDb)
  auth.ts              NextAuth options (Keycloak provider)
  db.ts                 Firestore CRUD (client SDK) + collection types
  curriculum.ts          static Grade 3 CBSE / Grade 6 IGCSE topic reference data
  ai.ts                  AI provider facade (dispatches to ollama.ts or gemini.ts)
  ollama.ts               local llm-platform provider (default)
  gemini.ts                Google Gemini provider (AI_PROVIDER=gemini)
  useActiveProfile.ts    profile context/hook
  demo.ts                 product-tour content (phases, scenes, planned items); updated each phase
  demoFeedback.ts          pure validation of tour feedback (unit-tested)
components/           see CLAUDE.md's design-system section for styling conventions
  demo/                    tour player, mock screens, feedback form
scripts/
  curriculum/            content pack → banks → Firestore (docs/curriculum-sources.md)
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

- **Student (learner):** username + password in Keycloak (no email needed), then name, grade and an optional **family code**. The server creates their `users` doc and their one profile. A learner never sees a profile picker.
- **Parent (guardian):** gets a family and a join code to share, a **Family page** (`/dashboard/family`) with the code and each kid's progress, and the profile picker for opening a kid's dashboard. A guardian can still add a **managed** profile for a kid with no login (the pre-2026-11-29 model).

Roles live in Firestore (`users.role`), not as Keycloak roles: they only gate UI, while data access is decided entirely by `profiles.member_user_ids`. Users, families and codes are written only server-side (`lib/family-server.ts`), so a kid can't promote themselves or add themselves to another family's data. A join code can only make the **joiner's** data visible to that family's guardians, never the reverse — see the comment at the top of `lib/family-server.ts`.

Not built yet: a second guardian joining an existing family, leaving or switching families, and removing a linked kid.

## What's deliberately out of scope (see `CLAUDE.md` for the full list)

Offline PWA caching, real Capacitor native builds (scaffolding only — see `docs/mobile.md` and ROADMAP Phase M), a parent-facing analytics dashboard, rate limiting on the AI routes, i18n, end-to-end tests (only unit tests so far), more than one guardian per family.
