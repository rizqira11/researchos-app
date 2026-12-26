import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { listJournals } from "@/lib/db/queries";

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = listJournals().find((j) => j.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Journal not found" }, { status: 404 });
  }
  const body = (await req.json()) as Record<string, unknown>;
  const db = getDb();

  db.prepare(
    `UPDATE journals SET is_shortlisted = ?, is_watchlisted = ?, verification_status = ?, verification_source = ?, last_verified_at = ? WHERE id = ?`
  ).run(
    typeof body.is_shortlisted === "boolean"
      ? body.is_shortlisted
        ? 1
        : 0
      : existing.is_shortlisted
      ? 1
      : 0,
    typeof body.is_watchlisted === "boolean"
      ? body.is_watchlisted
        ? 1
        : 0
      : existing.is_watchlisted
      ? 1
      : 0,
    typeof body.verification_status === "string"
      ? body.verification_status
      : existing.verification_status,
    typeof body.verification_source === "string"
      ? body.verification_source
      : existing.verification_source,
    typeof body.last_verified_at === "string"
      ? body.last_verified_at
      : existing.last_verified_at,
    id
  );

  const updated = listJournals().find((j) => j.id === id);
  return NextResponse.json({
    journal: updated,
  });
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  db.prepare("DELETE FROM journals WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}

export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
