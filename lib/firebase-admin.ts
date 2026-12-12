import "server-only";
import { getApps, initializeApp, cert, getApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { serverEnv } from "@/lib/server-env";
import { env } from "@/lib/env";

let cachedApp: App | null = null;

// Lazy on purpose: Next.js imports every route handler module during
// `next build`'s page-data collection, even though nothing is invoked. Eager
// initialization here would parse the service-account private key at build
// time and crash the build whenever a real key isn't available yet (e.g. a
// fresh checkout or a Docker image built before secrets are provisioned).
function getAdminApp(): App {
  if (!cachedApp) {
    // The Admin SDK doesn't share the client SDK's connectFirestoreEmulator
    // call (lib/firebase.ts) — it only routes to the emulator if this env
    // var is set before getFirestore() is first called. Without it, admin
    // routes (/api/ocr, /api/generate-quiz) silently query real Firestore
    // even when the rest of the app is using the emulator, so a profile
    // that only exists in the emulator looks like it doesn't exist at all
    // (surfaces as a 403 Forbidden, not an obvious "wrong database" error).
    if (env.useFirebaseEmulators) {
      process.env.FIRESTORE_EMULATOR_HOST = serverEnv.firestoreEmulatorHost;
      process.env.FIREBASE_AUTH_EMULATOR_HOST = serverEnv.authEmulatorHost;
    } else {
      // The reverse matters as much: the SDK obeys these variables whenever
      // they're set, and docker-compose.yml sets FIRESTORE_EMULATOR_HOST for
      // every machine. On the home host (real Firestore) a leftover value
      // would send every admin read and write to an emulator that isn't there.
      delete process.env.FIRESTORE_EMULATOR_HOST;
      delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
    }
    cachedApp = getApps().length
      ? getApp()
      : initializeApp({
          credential: cert({
            projectId: serverEnv.firebaseAdmin.projectId,
            clientEmail: serverEnv.firebaseAdmin.clientEmail,
            privateKey: serverEnv.firebaseAdmin.privateKey,
          }),
        });
  }
  return cachedApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

// Bypasses Firestore Security Rules — only use for server-side writes that
// have already been authorized in code (see route handlers under app/api/).
export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
