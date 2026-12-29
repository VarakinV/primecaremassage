import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/admin", "/staff", "/account"];

function isProtectedPath(pathname: string) {
  return (
    PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    pathname === "/portal" ||
    pathname === "/my-profile"
  );
}

function isMaintenanceExempt(pathname: string) {
  return (
    pathname === "/maintenance" ||
    pathname.startsWith("/maintenance/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt"
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const maintenanceMode = process.env.MAINTENANCE_MODE !== "false";

  if (maintenanceMode && !isMaintenanceExempt(pathname)) {
    const method = request.method.toUpperCase();
    const status = method === "GET" || method === "HEAD" ? 307 : 303;
    return NextResponse.redirect(new URL("/maintenance", request.url), status);
  }

  if (isProtectedPath(pathname)) {
    const sessionCookie = getSessionCookie(request);
    if (!sessionCookie) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|images/|robots.txt|sitemap.xml|llms.txt).*)",
  ],
};
