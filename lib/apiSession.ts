import "server-only";
import { NextResponse } from "next/server";
import { getSession, type SessionUser } from "@/lib/session";
import { FamilyError } from "@/lib/family-server";

type Handler = (session: { user: SessionUser }) => Promise<NextResponse>;

/** Runs `handler` with a signed-in session; maps FamilyError to its HTTP status. */
export async function withSession(handler: Handler): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return await handler(session);
  } catch (err) {
    if (err instanceof FamilyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
