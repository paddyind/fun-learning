import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, getAppUser, getFamilyForGuardian } from "@/lib/family-server";
import { readBooks, startImport } from "@/lib/books";

// Books (ROADMAP P8a), parents only: what's in this computer's books folder
// and the Import button. Returns names and counts, never book text.

async function requireGuardian(uid: string) {
  const user = await getAppUser(uid);
  const family = user ? await getFamilyForGuardian(user) : null;
  if (!user || !family) throw new FamilyError("Only a parent can open Books.", 403);
  return family;
}

export async function GET() {
  return withSession(async (session) => {
    await requireGuardian(session.user.id);
    return NextResponse.json(readBooks());
  });
}

export async function POST(request: Request) {
  return withSession(async (session) => {
    const family = await requireGuardian(session.user.id);
    const body = (await request.json().catch(() => ({}))) as { action?: string; all?: boolean };
    if (body.action !== "import") throw new FamilyError("Unknown action.", 400);
    const books = readBooks();
    if (!books.folder) throw new FamilyError("There's no books folder on this computer yet.", 409);
    if (books.running) throw new FamilyError("An import is already running. Give it a minute.", 409);
    startImport({ familyCode: family.join_code, all: Boolean(body.all) });
    return NextResponse.json({ started: "import" }, { status: 202 });
  });
}
