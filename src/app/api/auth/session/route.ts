import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getSessionPayload } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const session = getSessionPayload(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json(
      { error: "Sign in required" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  return NextResponse.json(
    {
      ok: true,
      user: {
        id: session.sub,
        email: session.email,
        name: session.name,
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
