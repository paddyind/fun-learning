# Mobile (Capacitor)

**Plan (ROADMAP Phase M):** Android first, as a sideloaded APK that opens the home host (M1), once the home host is up. iPhone later, after an Apple Developer account (M2).

## Why "thin wrapper," not a static app

Fun Learning is a server-rendered Next.js app — API routes (`/api/ocr`, `/api/generate-quiz`, ...), middleware-based auth guarding, NextAuth server sessions. That's fundamentally incompatible with Capacitor's usual model of bundling a static `index.html` + JS/CSS into the native shell (`next export` doesn't support any of those features).

So `capacitor.config.ts` instead points the native WebView at a **real deployed URL** of the app (`server.url`, sourced from `CAPACITOR_SERVER_URL`) — the native app is a thin wrapper around the actual hosted site, similar to a PWA-in-a-shell. This matches the original project brief's phrase "structured for future Capacitor mobile compilation": the codebase avoids anything that would block this (no server-only logic leaking into shared UI, clean `lib/` boundaries), but there's no static bundle to produce.

**Practical implication:** before building for a real device, `CAPACITOR_SERVER_URL` needs to point at a real HTTPS deployment — `http://localhost:3000` (the default) only works for a simulator/emulator running on the same machine as the dev server.

## What's scaffolded vs. not

Done:
- `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios` installed.
- `capacitor.config.ts`.
- `android/` and `ios/` native project folders (via `npx cap add android` / `npx cap add ios`) — committed to the repo like any other project config, with their build-output subdirectories git-ignored (Gradle caches, Pods, DerivedData — see `.gitignore`).
- `.github/workflows/mobile-build.yml` — **manual trigger only** (`workflow_dispatch`), never runs on push/PR. Builds an unsigned debug APK / unsigned simulator build, uploaded as a workflow artifact. This is deliberate: mobile builds are opt-in until there's an actual reason to produce one, per the "don't create apk/ipa by default" requirement.

Not done (out of scope until actually needed):
- Code signing (Android keystore, iOS certificate + provisioning profile) — no store-ready artifact is possible without these, and they're not configured on purpose.
- Native camera plugin — the upload page currently uses `<input type="file" capture="environment">`, which works in a Capacitor WebView but a native `@capacitor/camera` integration would be smoother.
- Native OAuth redirect handling for Keycloak inside the WebView (the web-based `signIn()` flow may need adjustment for a WebView context — not verified).
- Push notifications, deep linking, or any other native-only capability.

## Local commands

```bash
npm run cap:sync           # copy web assets + sync native config after any capacitor.config.ts change
npm run cap:open:android    # open the Android project in Android Studio (must be installed)
npm run cap:open:ios        # open the iOS project in Xcode (must be installed — CLT alone isn't enough)
```

This machine currently has Xcode Command Line Tools but not full Xcode, and no Android SDK — `cap add` itself doesn't need those (it just copies template files), but actually building/running does. Install Android Studio and/or full Xcode locally before using `cap:open:*`.

## Updates: web and app together (ROADMAP Release 1.5, C6)

The app is a thin shell that opens the live site, so **every web deploy updates the app's screens at once**; nothing needs reinstalling. An APK is only needed when the shell itself changes (`android/`, `capacitor.config.ts`, icons, the address it opens). The build is manual today because the only addresses were home LAN IPs over plain HTTP, which change and work only at home. Once the family cloud has its fixed `https://…run.app` address (C2), the workflow runs automatically on pushes to main that touch the shell, with that address built in, and publishes the APK as the GitHub release "Android app (latest)": one link to install or update, over the old app. The manual run stays for other addresses.

## Triggering a manual mobile build in CI

Actions tab → **Mobile build (manual)** → Run workflow → pick `android`, `ios`, or `both`, and provide a real `server_url` (not `localhost`). Downloads as a workflow artifact once it finishes.

What you actually get (checked 2026-12-06):

- **Android:** `assembleDebug` signs the APK with a debug key, so it **does install** on a phone by sideloading (allow "install unknown apps"). Since 2026-12-07 the workflow uses a **fixed debug key** from the repo secret `ANDROID_DEBUG_KEYSTORE_B64`, so a newer APK installs over the old one and keeps the sign-in. (Without the secret each run gets a throwaway key and the old app must be uninstalled first.) Not accepted by the Play Store, which needs a release key (ROADMAP M4).
- **iOS:** a **simulator-only** build; it can't be installed on an iPhone. A device build needs full Xcode and signing (free Apple ID for 7-day installs from Xcode, or the $99/yr developer account for TestFlight).

For the family's own devices, `server_url` is the home host's LAN address (`http://<home-host>:3000`), so the apps only work on the home Wi-Fi. Plain HTTP is already allowed on Android (`cleartext` in `capacitor.config.ts`); iOS needs an App Transport Security exception. Sign-in stays inside the app because `server.allowNavigation` lists the app's host, which is also Keycloak's (port 3510); if Keycloak ever runs elsewhere, fill the workflow's `keycloak_url`.

## Installing on the family's Android devices (ROADMAP M1, M3)

Do this after the home host is running (`docs/home-host.md`) and a phone's browser can open `http://<home-host>:3000`.

1. **Build:** GitHub → fun-learning → Actions → **Mobile build (manual)** → Run workflow: platform `android`, server_url `http://<home-host>:3000` (the laptop's reserved IP, e.g. `http://192.168.1.50:3000`), keycloak_url empty. About 10 minutes.
2. **Download:** open the finished run → Artifacts → `fun-learning-debug.apk` (a zip; unzip it to get `app-debug.apk`).
3. **Copy to the phone or tablet:** Google Drive, a USB cable, or email it to yourself, then tap the APK on the device. Allow "Install unknown apps" for the app you opened it from when Android asks.
4. **Sign in:** open Fun Learning, tap Sign in. The Keycloak page must open **inside** the app (no browser bar). Sign in as the kid; the dashboard appears.
5. **Device switch (M3):** finish a round on the phone, then open My history on the tablet and on the laptop's browser: the same round is there.
6. **Later builds** (same server_url): install over the old app; the kid stays signed in.

If the sign-in opens Chrome instead of staying in the app, the address in server_url differs from the one Keycloak uses (e.g. an IP vs a `.local` name): use the same form in both, and rebuild.
