import "server-only";
import { NextResponse } from "next/server";
import { getServerSession, type Session } from "next-auth";
import { authOptions } from "@/lib/auth";
import { FamilyError } from "@/lib/family-server";

type Handler = (session: Session & { user: { id: string } }) => Promise<NextResponse>;

/** Runs `handler` with a signed-in session; maps FamilyError to its HTTP status. */
export async function withSession(handler: Handler): Promise<NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return await handler(session as Session & { user: { id: string } });
  } catch (err) {
    if (err instanceof FamilyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
