import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { listWorks } from "@/lib/db/queries";

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = listWorks().find((w) => w.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Work not found" }, { status: 404 });
  }
  const body = (await req.json()) as Record<string, unknown>;
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE intellectual_properties SET registration_status = ?, registration_number = ?, commercialization_status = ?, updated_at = ? WHERE id = ?`
  ).run(
    typeof body.registration_status === "string"
      ? body.registration_status
      : existing.registration_status,
    body.registration_number !== undefined
      ? (body.registration_number as string | null)
      : existing.registration_number,
    typeof body.commercialization_status === "string"
      ? body.commercialization_status
      : existing.commercialization_status,
    now,
    id
  );

  return NextResponse.json({ work: listWorks().find((w) => w.id === id) });
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  db.prepare("UPDATE intellectual_properties SET deleted_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    id
  );
  return NextResponse.json({ deleted: true });
}

export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
