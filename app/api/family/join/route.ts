import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, joinFamily } from "@/lib/family-server";

export async function POST(request: Request) {
  return withSession(async (session) => {
    const { code } = (await request.json().catch(() => ({}))) as { code?: unknown };
    if (typeof code !== "string" || !code.trim()) throw new FamilyError("Enter your family code.", 400);
    const user = await joinFamily(session.user.id, code);
    return NextResponse.json({ user });
  });
}
