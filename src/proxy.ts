import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getSessionSecret } from "@/lib/auth/config";
import { verifyToken } from "@/lib/auth/token";

/**
 * First gate: no valid signed session cookie, no access to /dashboard or /client.
 * This is a fast pre-check only. Authorization is enforced again inside every server action
 * (requireFounder / requireClient), because a proxy alone must never be the only barrier.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const claims = await verifyToken(request.cookies.get(SESSION_COOKIE)?.value, getSessionSecret());

  if (!claims) {
    const url = new URL("/", request.url);
    url.searchParams.set("auth", "signin");
    return NextResponse.redirect(url);
  }

  // Founders and clients each get only their own portal.
  const onClientPortal = pathname === "/client" || pathname.startsWith("/client/");
  if (claims.role === "FOUNDER" && onClientPortal) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (claims.role === "CLIENT" && !onClientPortal) {
    return NextResponse.redirect(new URL("/client", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/client/:path*"],
};
