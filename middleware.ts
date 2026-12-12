import { NextResponse, type NextRequest } from "next/server";

// Signed-out visitors go to the home page (sign-in). This only checks that a
// session cookie is present; every API route verifies it (lib/session.ts).
export function middleware(request: NextRequest) {
  if (!request.cookies.get("__session")) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
