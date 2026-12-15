import { NextRequest, NextResponse } from "next/server";

/**
 * Routing shortcut only: decode the session cookie's payload to guard pages.
 * The Express API re-reads the role and sessionVersion from Postgres on every
 * request, so a forged cookie cannot access data.
 */
function decode(token: string | undefined): { userId?: string; role?: string; exp?: number } | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = decode(request.cookies.get("celebbio_session")?.value);
  const isAdmin = session?.role === "ADMIN";

  if (pathname.startsWith("/dashboard") && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (pathname.startsWith("/admin") && (!session || !isAdmin)) {
    return NextResponse.redirect(new URL(session ? "/dashboard" : "/login", request.url));
  }
  if ((pathname === "/login" || pathname === "/signup") && isAdmin) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/signup"],
};
