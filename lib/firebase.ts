import { getApps, initializeApp, getApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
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
export const auth = getAuth(app);

// Dev machines: emulated Auth + Firestore instead of real Firebase (see
// Dockerfile.emulator). Both are emulated together: emulated Firestore
// doesn't trust real sign-ins. Server-side code (inside the app's container)
// reaches the emulator by its compose service name; the browser reaches it on
// the same host it opened the app from (localhost on the Mac, the Mac's IP
// from a tablet on the home Wi-Fi).
if (env.useFirebaseEmulators && !globalThis.__firebaseEmulatorsConnected) {
  const host = typeof window === "undefined" ? "firebase-emulator" : window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  globalThis.__firebaseEmulatorsConnected = true;
}

declare global {
  // eslint-disable-next-line no-var
  var __firebaseEmulatorsConnected: boolean | undefined;
}
