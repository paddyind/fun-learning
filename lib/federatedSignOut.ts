import { signOut } from "next-auth/react";

// Ends both this app's session AND (if signed in via Keycloak) the
// upstream Keycloak SSO session — see
// app/api/auth/keycloak-logout-url/route.ts for why the latter matters.
export async function federatedSignOut() {
  let keycloakLogoutUrl: string | null = null;
  try {
    const res = await fetch("/api/auth/keycloak-logout-url");
    ({ url: keycloakLogoutUrl } = await res.json());
  } catch {
    // Fall through to a normal sign-out if this lookup fails for any reason.
  }

  await signOut({ redirect: false });
  window.location.href = keycloakLogoutUrl || "/";
}
