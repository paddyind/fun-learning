import "server-only";

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Server-only secrets. The `server-only` import makes any accidental
 * import of this file from client component code fail at build time
 * instead of silently shipping undefined/leaking secrets to the browser.
 */
export const serverEnv = (() => {
  // Public, browser-reachable issuer — also what Keycloak puts in every
  // token's `iss` claim (see identity-platform's KC_HOSTNAME). Used for
  // the authorization redirect and for `iss` validation.
  const keycloakIssuer = required("KEYCLOAK_ISSUER", process.env.KEYCLOAK_ISSUER);

  return {
    keycloak: {
      clientId: required("KEYCLOAK_CLIENT_ID", process.env.KEYCLOAK_CLIENT_ID),
      clientSecret: required("KEYCLOAK_CLIENT_SECRET", process.env.KEYCLOAK_CLIENT_SECRET),
      issuer: keycloakIssuer,
      // Where THIS app's own server reaches the same Keycloak for
      // token/userinfo/JWKS calls. Defaults to `issuer` (correct for
      // `npm run dev`, no Docker boundary); the Docker Compose `web`
      // service overrides this to `http://host.docker.internal:3510/...`
      // since `localhost` inside that container means the container
      // itself. Never used for `iss` validation — see lib/auth.ts and
      // identity-platform's docs/ONBOARDING.md "public issuer vs Docker
      // JWKS URL" for why mixing these up breaks token validation.
      internalIssuer: process.env.KEYCLOAK_INTERNAL_ISSUER || keycloakIssuer,
    },
    nextAuth: {
      url: required("NEXTAUTH_URL", process.env.NEXTAUTH_URL),
      secret: required("NEXTAUTH_SECRET", process.env.NEXTAUTH_SECRET),
    },
    firebaseAdmin: {
      projectId: required("FIREBASE_ADMIN_PROJECT_ID", process.env.FIREBASE_ADMIN_PROJECT_ID),
      clientEmail: required("FIREBASE_ADMIN_CLIENT_EMAIL", process.env.FIREBASE_ADMIN_CLIENT_EMAIL),
      privateKey: required("FIREBASE_ADMIN_PRIVATE_KEY", process.env.FIREBASE_ADMIN_PRIVATE_KEY).replace(
        /\\n/g,
        "\n"
      ),
    },
    // Only read when NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true — see
    // lib/firebase-admin.ts. Standard Firebase Admin SDK var name; default
    // is correct for `npm run dev`, docker-compose.yml overrides it to
    // firebase-emulator:8080 for the containerized run (same pattern as
    // KEYCLOAK_INTERNAL_ISSUER/OLLAMA_URL).
    firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || "localhost:8080",
    // AI_PROVIDER defaults to the local llm-platform (../llm-platform) —
    // see docs/architecture.md "AI provider". Set to "gemini" to use Google's
    // API instead, which then requires a real GEMINI_API_KEY.
    ai: {
      provider: (process.env.AI_PROVIDER === "gemini" ? "gemini" : "ollama") as "ollama" | "gemini",
      ollamaUrl: process.env.OLLAMA_URL || "http://localhost:3610",
      ollamaModel: process.env.OLLAMA_MODEL || "gemma3:4b",
    },
    gemini: {
      // Optional: only actually required when AI_PROVIDER=gemini. lib/gemini.ts
      // reads this lazily so an unset key never breaks the default Ollama path.
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    },
  };
})();
