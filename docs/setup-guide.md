# Setup Guide — what to configure before testing

The app builds and boots with the placeholder values already in `.env.local`, but almost nothing *works* until you provide real credentials for two services. This is the minimum path to a fully testable app.

## Status check: what's blocking you right now

| Feature | Needs | Status |
|---|---|---|
| Landing page, PWA install, dashboard shell | nothing | ✅ works |
| Sign-in | Firebase Authentication (the emulator on dev machines; Email/Password enabled for real, §1b) | ✅ with §1 |
| Kid profiles, subjects, quiz results, uploaded notes | Firebase service account (§1); Firestore + Auth emulated on dev machines | ✅ once §1 is done |
| Photo → notes (OCR), AI quiz generation, flashcards | Ollama (`../llm-platform`, default) or a Gemini key (§2); `AI_PROVIDER=none` switches them off | ✅ once an AI provider runs |

So: **Firebase first** (sign-in and data), **AI second** (photo notes and AI quizzes; practice from the school books needs no AI). For the family's free cloud deployment, see §6 (Vercel).

---

## 1. Firebase project (required)

### Why dev machines use the Firebase emulator

Development should never touch the family's real data, so dev machines run **Firestore and Auth as local emulators** (`Dockerfile.emulator`, `firebase.json`). Auth is emulated too because emulated Firestore doesn't trust real Auth tokens (see `docs/architecture.md`). The app doesn't use Cloud Storage at all, so the real project stays on the free Spark plan.

For real Firestore (the home host), see §1f and `docs/home-host.md`.

### 1a. Create the project
1. Go to the [Firebase Console](https://console.firebase.google.com/) → **Add project**.
2. Name it (e.g. `fun-learning-dev`). Google Analytics is optional — skip it for a dev project.

### 1b. Enable Authentication
1. **Build → Authentication → Get started**.
2. **Sign-in method → Email/Password → Enable** (leave "Email link" off). Kids' usernames become hidden addresses (`lib/login.ts`), so this one provider covers usernames and real emails. Free on the Spark plan.

### 1c. Register a Web app → get the 6 `NEXT_PUBLIC_FIREBASE_*` values
1. Project Overview → **⚙ Project settings → General** → scroll to "Your apps" → **Add app → Web** (`</>` icon).
2. Give it any nickname, skip Firebase Hosting.
3. Firebase shows a `firebaseConfig` object — copy each value into `.env.local`:

   | Firebase Console field | `.env.local` variable |
   |---|---|
   | `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
   | `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
   | `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
   | `storageBucket` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` |
   | `messagingSenderId` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
   | `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |

### 1d. Generate a service account key → get the 3 `FIREBASE_ADMIN_*` values
The server uses it for session cookies, family changes and kids' logins.

1. **⚙ Project settings → Service accounts** tab.
2. **Generate new private key** → downloads a JSON file. Treat it like a password — it's full admin access to your Firebase project.
3. From that JSON, copy into `.env.local`:

   | JSON field | `.env.local` variable |
   |---|---|
   | `project_id` | `FIREBASE_ADMIN_PROJECT_ID` |
   | `client_email` | `FIREBASE_ADMIN_CLIENT_EMAIL` |
   | `private_key` | `FIREBASE_ADMIN_PRIVATE_KEY` (keep the quotes and `\n` sequences exactly as in the JSON) |

### 1e. Leave `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`
Already set in `.env.local` by default. This routes Firestore and Auth to the local emulator container (`firebase-emulator` service in `docker-compose.yml`) instead of the real project — no rules deployment needed for local testing, since the emulator loads `firestore.rules` directly from the repo.

Emulator data **persists**: it's exported to `emulator-data/export` (gitignored, included in `cm backup`) when the container stops and imported on start. Delete that folder for a clean slate. A container that's killed rather than stopped (`docker kill`, power loss) loses changes since the last start. Inspect/browse data live at `http://localhost:4000` (Emulator UI) once the containers are running.

### 1f. Real Firestore (home host)
1. Enable Firestore (**Build → Firestore Database → Create database**, production mode). No Cloud Storage needed.
2. Deploy the security rules: `npx firebase-tools login && npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev`.
3. Set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` in that machine's `.env.local` and rebuild. Full home-host steps: `docs/home-host.md`.

---

## 2. Gemini API key (required for OCR + quizzes + flashcards)

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) → **Create API key**.
2. Copy it into `.env.local` as `GEMINI_API_KEY`.
3. Leave `GEMINI_MODEL` as its default (`gemini-2.5-flash`) unless you have a reason to change it — see `lib/gemini.ts` for why the model is env-configurable rather than hardcoded.

---

## 3. Sign-in accounts

There's no identity server to start. On a dev machine the Auth emulator holds the accounts (saved in `emulator-data/` with the data). Create an account on the home page (**Create an account**), or give the test users a login once:

```bash
npm run -s accounts            # who is in the database and how they sign in
npm run -s accounts -- --set "<user id>=parent1@example.com:parent12345"
```

The `/help` page lists the test accounts on dev machines. Accounts from before 2026-12-13 (Keycloak) keep their user id this way; see `docs/architecture.md` → "Sign-in".

---

## 4. Apply the changes

`.env.local` changes only take effect after a rebuild, because `NEXT_PUBLIC_*` values are baked into the client bundle at **build** time, not read at container start:

```bash
docker compose --env-file .env.local up -d --build
```

This starts the app plus `firebase-emulator` (Firestore + Auth; `COMPOSE_PROFILES=emulator`). Ollama for the AI helpers is the sibling `llm-platform` (`cm up fun-learning` starts it). Give the emulator a few seconds to finish starting before testing — check `docker compose logs firebase-emulator` if it can't be reached right away.

(Running locally with `npm run dev` instead picks up `.env.local` automatically on restart — no rebuild step needed there, but you'd need to run the Firebase emulator yourself outside Docker for uploads/OCR to work.)

---

## 5. Verify it worked

1. Open `http://localhost:3000`. **"Sign in"** with `parent1@example.com`/`parent12345` should land you on the profile picker instead of the "Something needs setting up" error card. If you still see that card, read its message — it now tells you specifically whether it's a Firebase config problem or a rules/permission problem (see `components/ProfileProvider.tsx`'s `friendlyFirebaseError`).
2. Create a profile → pick a subject → **Upload Notes** with a real textbook photo → confirm you get back extracted text (proves the AI provider + Firestore write work). Check `http://localhost:4000` (Emulator UI) to see the data land in real time.
3. **Take Challenge** on that subject → confirm 5 questions generate and confetti fires on a correct answer.

---

## 6. The family's free cloud: Vercel (no card)

The family uses the app at a `https://<name>.vercel.app` address on Vercel's free Hobby plan (personal, non-commercial use; no card), with the real Firestore and Firebase sign-in. Every push to `main` on GitHub deploys it.

1. **Firebase, once:** Email/Password enabled (§1b); rules and indexes deployed (§1f).
2. **Vercel account:** [vercel.com/signup](https://vercel.com/signup) → **Continue with GitHub** → Hobby. No card is asked for.
3. **Import the project:** Add New → Project → `fun-learning` → **Environment Variables**: paste the whole settings file (Vercel splits a pasted `.env` into variables) → **Deploy**. The settings are the six `NEXT_PUBLIC_FIREBASE_*` values, the three `FIREBASE_ADMIN_*` values, `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` and `AI_PROVIDER=none`. Never commit them.
4. **Accounts:** people from before 2026-12-13 get a login with their old user id (`npm run -s accounts -- --real --set …`, on a machine with the real service account); new people just sign up.
5. **Check:** open the address on a phone on mobile data, sign in, and see the progress.

`vercel.json` runs the server code in Mumbai (`bom1`). For other families (commercial use) the paid option is Cloud Run with a card on file (`docs/solution-architecture.md` §7).
