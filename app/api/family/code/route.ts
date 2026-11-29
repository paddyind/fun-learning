import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, getAppUser, regenerateCode } from "@/lib/family-server";

// POST = replace the family's join code; the old one stops working at once.
export async function POST() {
  return withSession(async (session) => {
    const user = await getAppUser(session.user.id);
    if (!user) throw new FamilyError("Finish setting up your account first.", 409);
    const join_code = await regenerateCode(user);
    return NextResponse.json({ join_code });
  });
}
