import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, getAppUser, kidLogins } from "@/lib/family-server";

// Parent-only: how each kid in the family signs in (profile id -> username).
export async function GET() {
  return withSession(async (session) => {
    const user = await getAppUser(session.user.id);
    if (!user) throw new FamilyError("Finish setting up your account first.", 409);
    return NextResponse.json({ logins: await kidLogins(user) });
  });
}
