# Home host setup (Windows laptop)

> **Status 2026-12-13:** this describes the Windows laptop as it runs today: the older version with Keycloak sign-in, on the same real Firestore. The family is moving to the free cloud address (Vercel, `setup-guide.md` §6) with Firebase sign-in, keeping all progress. Until the laptop moves over (ROADMAP Release 1.5, V5), **don't rebuild it with new code** (`cm up fun-learning --build`): the running app keeps working as is. Moving it over later means either stopping it (the kids use the Vercel address) or pulling and rebuilding with `.env.local` cleaned of the `KEYCLOAK_*` and `NEXTAUTH_*` lines.

The Windows laptop runs the copy of Fun Learning the family actually uses. Development happens elsewhere (the Mac, with the local Firebase emulator). This guide sets up the laptop so that:

- kids' accounts, quizzes and history live in **real Firestore** (project `fun-learning-dev`, free Spark plan), so nothing is lost when containers restart or the laptop is rebuilt;
- phones and tablets on the home Wi-Fi can open the app and add it to their home screen.

| | Dev machine (Mac) | Home host (Windows) |
|---|---|---|
| Data | Firebase emulator, persisted to `emulator-data/` | Real Firestore `fun-learning-dev` |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` | `true` | `false` |
| App URL | `http://localhost:3000` | `http://<home-host>:3000` |
| Keycloak URL | `http://localhost:3510` | `http://<home-host>:3510` |
| Accounts | Test user `parent1@example.com` | Real family accounts |

`<home-host>` is the name or address phones use to reach the laptop. Two options:

- **Fixed IP (most reliable):** reserve an IP for the laptop in the router's DHCP settings, for example `192.168.1.50`.
- **mDNS name:** `<windows-computer-name>.local`. This works on iPhones and recent Android versions, but not on every Android device.

Pick one and use it everywhere below.

## One-time setup

### 1. Firebase (from any machine, once)

1. Firebase console → `fun-learning-dev` → **Build → Authentication → Get started**. No sign-in provider needs to be enabled: the app signs in with custom tokens minted by `/api/firebase-token`.
2. Firestore already exists (`(default)` database). Deploy the rules and indexes from the repo:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev
   ```
   Re-run this whenever `firestore.rules` or `firestore.indexes.json` change.
3. Cloud Storage is **not** needed. Photos go straight to `/api/ocr` and only the extracted text is saved, so the free Spark plan is enough.

### 2. Windows / WSL

1. Docker Desktop: **Settings → General → Start Docker Desktop when you sign in**, so the app comes back after a reboot.
2. In WSL: `cm init`, `cm secrets import` (or `cm secrets pull`) to get `.env.local` files onto this machine. See `cm-infra/WINDOWS-SETUP.md`.
3. Windows firewall (PowerShell as Administrator), so phones can reach the ports:
   ```powershell
   New-NetFirewallRule -DisplayName "Fun Learning (LAN)" -Direction Inbound -Protocol TCP -LocalPort 3000,3510 -Action Allow -Profile Private
   ```
   Make sure the home Wi-Fi is set as a **Private** network in Windows.

### 3. identity-platform `.env`

```bash
KC_PUBLIC_URL=http://<home-host>:3510
```

Every app on this machine that uses Keycloak must then use the same host in its issuer URL (for example, library-management's Keycloak URL), because Keycloak stamps this URL into every token.

### 4. fun-learning `.env.local`

Change these from the dev values:

```bash
NEXTAUTH_URL=http://<home-host>:3000
KEYCLOAK_ISSUER=http://<home-host>:3510/realms/fun-learning
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false
```

Leave `KEYCLOAK_INTERNAL_ISSUER` alone (`docker-compose.yml` sets it to `host.docker.internal`).

### 5. Start and register

```bash
cm up fun-learning                                   # also starts identity, llm, observability
./scripts/configure-keycloak-realm.sh                # username sign-up, no email needed (existing realms)
./scripts/register-home-host.sh http://<home-host>:3000
```

`configure-keycloak-realm.sh` applies the sign-up settings from the realm file to a realm that already exists (Keycloak only imports the file into a new realm). `register-home-host.sh` adds the home host's login redirect, web origin and logout redirect to the Keycloak client. It only adds entries and is safe to re-run.

`NEXT_PUBLIC_*` values are baked into the build, so after any `.env.local` change rebuild with `cm up fun-learning --build` (or `docker compose --env-file .env.local up -d --build`).

## Check it works

1. On the laptop, open `http://<home-host>:3000` (use this address, not `localhost`, so the login cookies match what phones use). Tap **Create an account**, register, choose **I'm a parent** and note the family code.
2. On a kid's device: **Create an account**, choose **I'm a student**, enter name, grade and the code, and take a quiz. In the Firebase console, `users`, `families`, `profiles` and `quiz_results` now have documents, and the parent's Family page shows the quiz.
3. Restart everything (`cm stop`, then `cm up fun-learning`). The profile and quiz history are still there.
4. On a phone on the same Wi-Fi, open the same URL and sign in with the same account.
   - **iPhone/iPad (Safari):** Share → **Add to Home Screen**.
   - **Android (Chrome):** ⋮ menu → **Add to Home screen** / **Install app**.

## Updating the home host

Code changes are made on the Mac and pushed. On the laptop:

```bash
cd fun-learning && git pull && cm up fun-learning --build
```

If `firestore.rules` changed, also redeploy them (step 1.2).

## Loading school-book questions

The question banks are written on the Mac and checked against the Mac's emulator first. To put them in the family's real Firestore:

1. **Get the questions** (`docs/curriculum-sources.md` → "Books"): make the books folder `C:\Users\<you>\Documents\Fun Learning Books`, and in `.env.local` set `CURRICULUM_DIR` and `CONTENT_HOST_DIR` to `/mnt/c/Users/<you>/Documents/Fun Learning Books`, `CONTENT_MACHINE=home-laptop`, `APP_UID`/`APP_GID` (`id -u`, `id -g`). Download the newest `Grade 3 – …` and `Grade 6 – …` folders from the family's Google Drive into it (unzip if Windows downloads a zip). Rebuild, sign in as the parent, Family → **Books** → **Import**. Steps 2–3 below are the terminal way.
2. **Once:** run `npm ci` in `fun-learning` in WSL, so the scripts can run outside Docker.
3. **Check, then import:**
   ```bash
   cd fun-learning
   npm run -s bank:check -- --grade "Grade 3"
   npm run bank:import -- --grade "Grade 3" --real
   npm run -s bank:check -- --grade "Grade 6"
   npm run bank:import -- --grade "Grade 6" --real
   ```
   Do it once per grade folder you copied. Each child sees the chapters for the grade on their profile.
   The import uses the `FIREBASE_ADMIN_*` account from `.env.local` and finds the family by itself when there's only one. Otherwise add `--family-code <code>` (the code on the parent's Family page on this host, not the Mac's).
4. In the app, each family member now sees the chapters under **My school books**. The Android app (ROADMAP Phase M) opens this same home host, so it shows the same chapters and progress with nothing extra to load.

Re-running replaces what's there. **After this first time, new questions come in from the app:** put the new dated folder in the books folder, then Family → Books → **Import** (or `npm run -s books:import` here). `--real` only works on this machine: on the Mac (emulator) the script refuses it.

## Bringing the kids' Mac progress over (once, ROADMAP A7)

The Mac pilot's XP, streaks, practice rounds, mock tests, tests and history move onto the kids' new accounts here. Do it after the parent and both kids have signed up on this host and linked with the family code, and after **both grades' banks are imported** (progress on a chapter that isn't here yet is dropped).

1. **On the Mac:** `cd fun-learning && npm run -s progress:move -- --export ~/fl-progress.json`. It lists each profile and what it holds.
2. Copy `~/fl-progress.json` to the laptop's WSL home (USB stick or the family's private Drive; it's family data, don't share it).
3. **On the laptop, dry run:** `npm run -s progress:move -- --import ~/fl-progress.json --real`. It shows, per kid, the XP before and after and how many rounds, chapters and tests move. Profiles are matched by name; if a kid used a different name here, add `--map "Kiddo=<new name>"`. Profiles with no match (e.g. old test profiles) are skipped.
4. **Apply:** the same command with `--apply`. It refuses to run a second time for the same kid, so nothing doubles.
5. Delete `~/fl-progress.json` on both machines. Sign in as each kid: My history shows the Mac rounds.

XP is added to whatever the kid earned here so far, and the streak keeps the higher value.

## Backups

- **Keycloak accounts:** `cm backup` dumps identity-platform's Postgres. Run it before reinstalling the laptop.
- **Firestore data:** `cm backup` also saves a full JSON copy of Firestore (`npm run backup:firestore`, ROADMAP A6) in the same encrypted bundle. Firestore itself is in Google's cloud, so a laptop failure loses no kid data, but the copy protects against mistakes (a bad import, a deleted profile). Run `cm backup` weekly, and always before reinstalling the laptop; keep the bundle off the laptop (the family's private Drive is fine, it's encrypted). Details and restore: `docs/backup.md`.
- Losing the Keycloak database means the kids' accounts need re-creating and re-linking to their data, so the bundle matters most for that.

## Limits of this setup

- Plain `http` on the LAN means no service worker, so there's no offline mode. Phones need to be on the home Wi-Fi.
- The app works only while the laptop is on. Away-from-home access (Tailscale) and cloud hosting are in `ROADMAP.md` Phase E.
