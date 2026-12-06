import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";

export const dynamic = "force-dynamic";

const startedAt = new Date().toISOString();

async function check(name: string, fn: () => Promise<unknown>) {
  const t = Date.now();
  try {
    await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 3000))]);
    return { name, ok: true, ms: Date.now() - t };
  } catch {
    return { name, ok: false, ms: Date.now() - t };
  }
}

/**
 * Health for probes and the observability stack (docs/solution-architecture.md
 * → Observability). Public, so it returns no data and no error details.
 *
 *   GET /api/health          liveness: the app is serving (no external calls; probe this)
 *   GET /api/health?ready=1  readiness: also checks Firestore and Keycloak (one read each;
 *                            don't probe it every few seconds against real Firestore)
 */
export async function GET(req: Request) {
  const base = { status: "ok", service: "fun-learning", started_at: startedAt };
  if (new URL(req.url).searchParams.get("ready") !== "1") return NextResponse.json(base);

  const checks = await Promise.all([
    check("firestore", () => getAdminDb().collection("_health").doc("probe").get()),
    check("keycloak", async () => {
      const issuer = process.env.KEYCLOAK_INTERNAL_ISSUER || process.env.KEYCLOAK_ISSUER;
      const r = await fetch(`${issuer}/.well-known/openid-configuration`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
    }),
  ]);
  const ok = checks.every((c) => c.ok);
  return NextResponse.json({ ...base, status: ok ? "ok" : "degraded", checks }, { status: ok ? 200 : 503 });
}
