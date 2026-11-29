import { NextResponse } from "next/server";
import { withSession } from "@/lib/apiSession";
import { FamilyError, onboardUser } from "@/lib/family-server";
import type { Grade, UserRole } from "@/lib/db";

interface OnboardingBody {
  role: UserRole;
  name?: string;
  grade?: Grade;
  code?: string;
}

export async function POST(request: Request) {
  return withSession(async (session) => {
    const body = (await request.json().catch(() => ({}))) as Partial<OnboardingBody>;
    if (body.role !== "guardian" && body.role !== "learner") {
      throw new FamilyError("Choose student or parent.", 400);
    }
    const result = await onboardUser(session.user.id, {
      role: body.role,
      displayName: session.user.name ?? "",
      name: typeof body.name === "string" ? body.name.slice(0, 40) : undefined,
      grade: body.grade,
      code: typeof body.code === "string" ? body.code : undefined,
    });
    return NextResponse.json(result);
  });
}
