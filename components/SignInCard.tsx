"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { KeyRound, Loader2, UserPlus } from "lucide-react";
import Button from "@/components/ui/Button";

// NextAuth passes back a coarse error code via ?error=, not a message.
// OAuthSignin/OAuthCallback/Callback mean Keycloak itself is unreachable or
// misconfigured (identity-platform not running, or KEYCLOAK_ISSUER pointing
// at the wrong host), so say that instead of a generic "check your details"
// (which reads like a password typo, not a missing server).
function describeAuthError(error: string): string {
  if (["OAuthSignin", "OAuthCallback", "Callback", "OAuthCreateAccount"].includes(error)) {
    return "We couldn't reach the sign-in server. Make sure identity-platform is running (see /help), then try again.";
  }
  return "That didn't work. Please try again.";
}

export default function SignInCard({ error }: { error?: string }) {
  const [loading, setLoading] = useState<"signin" | "signup" | null>(null);

  const handleSignIn = () => {
    setLoading("signin");
    signIn("keycloak", { callbackUrl: "/dashboard" });
  };

  // Opens Keycloak's registration form instead of its login form. Keycloak
  // 26.0 ignores OIDC `prompt=create`, but serves registration at
  // .../openid-connect/registrations with the same query params as /auth.
  // So: let NextAuth build the normal authorize URL (setting its state/PKCE
  // cookies, exactly what signIn() does), swap the endpoint, then navigate.
  // Requires registrationAllowed on the realm. Falls back to plain sign-in
  // (where Keycloak shows a "Register" link anyway) if anything fails.
  const handleSignUp = async () => {
    setLoading("signup");
    try {
      const { csrfToken } = await (await fetch("/api/auth/csrf")).json();
      const res = await fetch("/api/auth/signin/keycloak", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ csrfToken, callbackUrl: "/dashboard", json: "true" }),
      });
      const { url } = (await res.json()) as { url?: string };
      if (!url?.includes("/protocol/openid-connect/auth")) throw new Error("unexpected sign-in URL");
      window.location.href = url.replace("/protocol/openid-connect/auth", "/protocol/openid-connect/registrations");
    } catch {
      signIn("keycloak", { callbackUrl: "/dashboard" });
    }
  };

  return (
    <div className="w-full max-w-sm space-y-3 rounded-3xl bg-surface p-6 text-left shadow-xl ring-1 ring-line">
      <Button className="flex w-full items-center justify-center gap-2" onClick={handleSignIn} disabled={loading !== null}>
        {loading === "signin" ? <Loader2 className="animate-spin" size={20} /> : <KeyRound size={20} />}
        Sign in
      </Button>
      <Button
        variant="secondary"
        className="flex w-full items-center justify-center gap-2"
        onClick={handleSignUp}
        disabled={loading !== null}
      >
        {loading === "signup" ? <Loader2 className="animate-spin" size={20} /> : <UserPlus size={20} />}
        Create an account
      </Button>

      {error && (
        <p className="text-center text-sm font-semibold text-red-500 dark:text-red-400">{describeAuthError(error)}</p>
      )}
    </div>
  );
}
