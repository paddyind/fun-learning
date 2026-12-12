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
  return {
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
    // OLLAMA_URL).
    firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || "localhost:8080",
    // Same for the Auth emulator (sign-in and session cookies on dev machines).
    authEmulatorHost: process.env.FIREBASE_AUTH_EMULATOR_HOST || "localhost:9099",
    // AI_PROVIDER defaults to the local llm-platform (../llm-platform) —
    // see docs/architecture.md "AI provider". "gemini" uses Google's API
    // (needs GEMINI_API_KEY); "none" switches the AI helpers off (a host with
    // no AI, e.g. the free Vercel deployment: practice and tests don't use AI).
    ai: {
      provider: (["gemini", "none"].includes(process.env.AI_PROVIDER ?? "") ? process.env.AI_PROVIDER : "ollama") as
        | "ollama"
        | "gemini"
        | "none",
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
