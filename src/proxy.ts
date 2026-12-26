import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth/session";

const PUBLIC_API_ROUTES = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = isValidSessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );

  if (pathname === "/login") {
    return signedIn
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }
  if (signedIn || PUBLIC_API_ROUTES.has(pathname)) {
    return NextResponse.next();
  }
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Sign in required" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  const res = NextResponse.redirect(login);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image|favicon\\.ico$).*)"],
};
