import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  isAuthConfigured,
  isSameOrigin,
  sessionCookieOptions,
  verifyOwnerPassword,
} from "@/lib/auth/session";
import { clearAttempts, clientKey, takeAttempt } from "@/lib/auth/throttle";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request refused" }, { status: 403 });
  }
  if (!isAuthConfigured()) {
    return NextResponse.json({ error: "Owner login is not set up yet." }, { status: 503 });
  }

  const key = clientKey(req);
  const retryAfter = takeAttempt(key);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in 15 minutes." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;
  if (
    typeof password !== "string" ||
    password.length > 256 ||
    !(await verifyOwnerPassword(password))
  ) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  clearAttempts(key);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    ...sessionCookieOptions,
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
