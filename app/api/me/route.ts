import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { getFamilyForGuardian, migrateLegacyProfiles } from "@/lib/family-server";

// Who am I in this app? Called by ProfileProvider before it reads any
// profiles. Also migrates pre-2026-11-29 parent-owned profiles first, so the
// member_user_ids query that follows finds them.
// `user: null` means the account is signed in but hasn't been onboarded.
export async function GET() {
  return withSession(async (session) => {
    const user = await migrateLegacyProfiles(session.user.id, session.user.name ?? "");
    const family = user ? await getFamilyForGuardian(user) : null;
    return NextResponse.json({ user, family });
  });
}
