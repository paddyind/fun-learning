import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase-admin";
import { SESSION_COOKIE, SESSION_MAX_AGE_MS } from "@/lib/session";

// POST {idToken}: start (or refresh) the server session after a Firebase
// sign-in. DELETE: sign out. See lib/session.ts.
export async function POST(request: Request) {
  const { idToken } = (await request.json().catch(() => ({}))) as { idToken?: unknown };
  if (typeof idToken !== "string" || !idToken) return NextResponse.json({ error: "Missing token" }, { status: 400 });
  try {
    await getAdminAuth().verifyIdToken(idToken);
    const cookie = await getAdminAuth().createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_MS });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      // Plain http on a home network can't keep a secure cookie.
      secure: new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_MS / 1000,
    });
    return res;
  } catch (err) {
    console.error("Couldn't start a session:", err);
    return NextResponse.json({ error: "Sign-in couldn't be checked. Please try again." }, { status: 401 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
