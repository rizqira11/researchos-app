import { NextResponse } from "next/server";
import {
  findAccountByEmail,
  isValidEmail,
  normalizeEmail,
  verifyPassword,
} from "@/lib/auth/accounts";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  isAuthConfigured,
  isSameOrigin,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { clearAttempts, clientKey, takeAttempt } from "@/lib/auth/throttle";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request refused" },
      { status: 403 }
    );
  }
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Authentication is not configured yet." },
      { status: 503 }
    );
  }

  const key = `login:${clientKey(req)}`;
  const retryAfter = takeAttempt(key);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    email?: unknown;
    password?: unknown;
  } | null;

  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!isValidEmail(email) || password.length === 0 || password.length > 256) {
    return NextResponse.json(
      { error: "Email atau kata sandi salah." },
      { status: 401 }
    );
  }

  const account = await findAccountByEmail(email);
  if (!account || !(await verifyPassword(password, account.passwordHash))) {
    return NextResponse.json(
      { error: "Email atau kata sandi salah." },
      { status: 401 }
    );
  }

  clearAttempts(key);
  const res = NextResponse.json({
    ok: true,
    user: {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
    },
  });
  res.cookies.set(SESSION_COOKIE, createSessionToken(account), {
    ...sessionCookieOptions,
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
