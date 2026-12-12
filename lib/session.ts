import "server-only";
import { cookies } from "next/headers";
import { getAdminAuth } from "@/lib/firebase-admin";
import { loginName } from "@/lib/login";

// Server side of Firebase sign-in. The browser signs in with Firebase
// Authentication, then posts its ID token to /api/session, which swaps it for
// a Firebase session cookie (httpOnly, 14 days). Route handlers and server
// pages read the signed-in user from that cookie. The browser's Firestore
// calls use the same Firebase sign-in directly, so security rules see the same
// user id (request.auth.uid).

export const SESSION_COOKIE = "__session";
export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  /** The username they sign in with (or their email). */
  name: string;
}

export async function getSession(): Promise<{ user: SessionUser } | null> {
  const cookie = cookies().get(SESSION_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const token = await getAdminAuth().verifySessionCookie(cookie);
    return { user: { id: token.uid, name: loginName(token.email) } };
  } catch {
    return null;
  }
}
