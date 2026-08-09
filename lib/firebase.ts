import { getApps, initializeApp, getApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { env } from "@/lib/env";

const firebaseConfig = {
  apiKey: env.firebase.apiKey,
  authDomain: env.firebase.authDomain,
  projectId: env.firebase.projectId,
  storageBucket: env.firebase.storageBucket,
  messagingSenderId: env.firebase.messagingSenderId,
  appId: env.firebase.appId,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

// Local-testing-only: emulated Auth + Firestore + Storage instead of real
// Firebase (see Dockerfile.emulator and docs/setup-guide.md for why).
// Auth is emulated too — a real production Firebase Auth ID token is not
// trusted by emulated Firestore/Storage (every authenticated request gets
// rejected even though sign-in itself appears to succeed), so all three
// have to be emulated together, not just Firestore/Storage. The
// custom-token bridge (lib/firebase-admin.ts) still mints tokens with the
// REAL service account — the Auth emulator is specifically designed to
// accept those.
//
// The emulator container is reachable at a different hostname depending on
// where this code runs: server-side (inside the app's own Docker
// container) reaches it via the docker-compose service name, while
// client-side (the user's browser, outside any container) reaches it via
// the published localhost port — same split as the Keycloak dual-hostname
// problem this project solved for auth (see docs/architecture.md).
if (env.useFirebaseEmulators && !globalThis.__firebaseEmulatorsConnected) {
  const host = typeof window === "undefined" ? "firebase-emulator" : "localhost";
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectStorageEmulator(storage, host, 9199);
  globalThis.__firebaseEmulatorsConnected = true;
}

declare global {
  // eslint-disable-next-line no-var
  var __firebaseEmulatorsConnected: boolean | undefined;
}
