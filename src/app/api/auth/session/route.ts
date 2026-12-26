import { NextResponse } from "next/server";

// The proxy answers 401 before this route when the session has ended.
export async function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
