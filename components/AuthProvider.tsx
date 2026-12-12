"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, signOut, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { loginName } from "@/lib/login";

// Firebase sign-in on the browser side. Firebase keeps the user signed in on
// this device and refreshes their token about once an hour; each new token is
// posted to /api/session so the server's session cookie stays fresh too
// (lib/session.ts). "authenticated" means both are ready, so Firestore calls
// and API routes see the same user.

export interface AuthUser {
  id: string;
  /** The username they sign in with (or their email). */
  name: string;
}
type Status = "loading" | "authenticated" | "unauthenticated";

const AuthContext = createContext<{ user: AuthUser | null; status: Status }>({ user: null, status: "loading" });

export async function startServerSession(user: User): Promise<boolean> {
  const idToken = await user.getIdToken();
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  return res.ok;
}

/** Signs out of Firebase and the server, then goes to the home page. */
export async function signOutEverywhere() {
  await fetch("/api/session", { method: "DELETE" }).catch(() => undefined);
  await signOut(auth).catch(() => undefined);
  window.location.href = "/";
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: AuthUser | null; status: Status }>({ user: null, status: "loading" });

  useEffect(
    () =>
      onIdTokenChanged(auth, async (user) => {
        if (!user) {
          setState({ user: null, status: "unauthenticated" });
          return;
        }
        const ok = await startServerSession(user).catch(() => false);
        setState(
          ok ? { user: { id: user.uid, name: loginName(user.email) }, status: "authenticated" } : { user: null, status: "unauthenticated" }
        );
      }),
    []
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
