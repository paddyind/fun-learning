import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { serverEnv } from "@/lib/server-env";

// NextAuth's own "Sign out" only ends THIS app's session — it never tells
// Keycloak, which keeps its own SSO session alive in the browser. The next
// "Sign in with Keycloak" click then hits an active SSO session instead of
// a fresh login form, which can surface as a confusing
// RESTART_AUTHENTICATION_ERROR / "already_logged_in" in Keycloak's logs
// instead of a clean silent re-login. Ending the Keycloak session too
// (via its end_session_endpoint, using the id_token captured in
// lib/auth.ts's jwt callback) avoids that class of bug — see
// components/DashboardShell.tsx / ProfileProvider.tsx's use of this route.
export async function GET(request: NextRequest) {
  const token = await getToken({ req: request, secret: serverEnv.nextAuth.secret });

  if (!token?.idToken) {
    // Demo account (no id_token) or no session — nothing to federate.
    return NextResponse.json({ url: null });
  }

  const logoutUrl = new URL(`${serverEnv.keycloak.issuer}/protocol/openid-connect/logout`);
  logoutUrl.searchParams.set("id_token_hint", token.idToken);
  logoutUrl.searchParams.set("post_logout_redirect_uri", serverEnv.nextAuth.url);

  return NextResponse.json({ url: logoutUrl.toString() });
}
