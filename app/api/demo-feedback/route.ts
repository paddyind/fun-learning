import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { cleanFeedback } from "@/lib/demoFeedback";
import { DEMO_EDITION, DEMO_PAY, DEMO_ROLES, DEMO_TOPICS } from "@/lib/demo";

/**
 * Public (no sign-in): feedback from the product tour at /demo. Written with
 * the Admin SDK to `demo_feedback`, which clients can neither read nor write
 * (firestore.rules). Read it with `npm run -s feedback:list` (docs/demo.md).
 */

// Simple per-address limit. In memory, so it resets on restart; enough for a
// home host, not for a public deployment (ROADMAP C7 / F8).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recent = new Map<string, number[]>();

function allowed(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    recent.set(ip, hits);
    return false;
  }
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 1000) recent.clear();
  return true;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) {
    return NextResponse.json({ error: "Too many submissions; try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const result = cleanFeedback(body, {
    editions: [DEMO_EDITION.id],
    roles: DEMO_ROLES,
    pays: DEMO_PAY,
    topics: DEMO_TOPICS.map((t) => t.id),
  });
  // A filled honeypot gets a normal-looking reply, so bots don't learn anything.
  if (result === "spam") return NextResponse.json({ ok: true });
  if (result === "empty") return NextResponse.json({ error: "Nothing to send." }, { status: 400 });

  try {
    await getAdminDb().collection("demo_feedback").add({ ...result, created_at: FieldValue.serverTimestamp() });
  } catch (err) {
    console.error("demo feedback write failed", err);
    return NextResponse.json({ error: "Couldn't save feedback." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
