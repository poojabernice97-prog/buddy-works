import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PUBLIC_PATHS = new Set([
  "/login",
  "/auth/callback",
  "/api/health",
  "/api/cron/morning-checkin",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    if (pathname === "/api/cron/morning-checkin") {
      return NextResponse.next();
    }
    if (pathname === "/login" || pathname.startsWith("/auth/")) {
      const { supabaseResponse, user } = await updateSession(request);
      if (pathname === "/login" && user) {
        const next = request.nextUrl.searchParams.get("next") ?? "/";
        const dest = request.nextUrl.clone();
        dest.pathname = next.startsWith("/") ? next : "/";
        dest.search = "";
        return NextResponse.redirect(dest);
      }
      return supabaseResponse;
    }
    return NextResponse.next();
  }

  const { supabaseResponse, user } = await updateSession(request);

  if (!user) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Logged-out visitors see the marketing page; everything else still requires sign-in.
    if (pathname === "/") {
      return supabaseResponse;
    }
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};