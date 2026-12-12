import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, getAppUser, handOverKid, removeKid, renameKid } from "@/lib/family-server";

// Parent-only: fix a kid's name (PATCH {name}), give the profile to another kid's
// login (PATCH {give_to: profileId}) or remove a kid added by mistake (DELETE).
async function guardian(uid: string) {
  const user = await getAppUser(uid);
  if (!user) throw new FamilyError("Finish setting up your account first.", 409);
  return user;
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  return withSession(async (session) => {
    const { name, give_to } = (await request.json().catch(() => ({}))) as { name?: unknown; give_to?: unknown };
    const user = await guardian(session.user.id);
    if (typeof give_to === "string") await handOverKid(user, params.id, give_to);
    else if (typeof name === "string") await renameKid(user, params.id, name);
    else throw new FamilyError("Give a name.", 400);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  return withSession(async (session) => {
    const result = await removeKid(await guardian(session.user.id), params.id);
    return NextResponse.json(result);
  });
}
