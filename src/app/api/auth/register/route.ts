import { NextResponse } from "next/server";
import {
  AccountExistsError,
  createAccount,
  isValidEmail,
  normalizeEmail,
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
import { runWithUserId } from "@/lib/auth/user-context";
import { writeWorkspace } from "@/lib/db/blob-sync";
import { getDb } from "@/lib/db/sqlite";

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

  const key = `register:${clientKey(req)}`;
  const retryAfter = takeAttempt(key);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    fullName?: unknown;
    email?: unknown;
    password?: unknown;
  } | null;

  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (fullName.length < 2 || fullName.length > 80) {
    return NextResponse.json(
      { error: "Nama lengkap harus 2 sampai 80 karakter." },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Format email tidak valid." },
      { status: 400 }
    );
  }
  if (password.length < 8 || password.length > 256) {
    return NextResponse.json(
      { error: "Kata sandi minimal 8 karakter." },
      { status: 400 }
    );
  }

  try {
    const account = await createAccount({ email, fullName, password });

    // Initialize the new user's isolated SQLite workspace with their profile.
    await runWithUserId(account.id, () =>
      writeWorkspace(async () => {
        const db = getDb();
        db.prepare(
          "UPDATE profiles SET full_name = ?, email = ?, updated_at = ? WHERE id = 'local-user'"
        ).run(account.fullName, account.email, new Date().toISOString());
      })
    );

    clearAttempts(key);
    const res = NextResponse.json(
      {
        ok: true,
        user: {
          id: account.id,
          email: account.email,
          fullName: account.fullName,
        },
      },
      { status: 201 }
    );
    res.cookies.set(SESSION_COOKIE, createSessionToken(account), {
      ...sessionCookieOptions,
      maxAge: SESSION_TTL_SECONDS,
    });
    return res;
  } catch (err) {
    if (err instanceof AccountExistsError) {
      return NextResponse.json(
        { error: "Email ini sudah terdaftar. Silakan masuk." },
        { status: 409 }
      );
    }
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: "Gagal membuat akun. Coba lagi." },
      { status: 500 }
    );
  }
}
