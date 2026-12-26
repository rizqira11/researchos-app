import { NextResponse } from "next/server";
import { z } from "zod";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";

const patchSchema = z.object({
  status: z.enum(["Saved", "Shortlisted", "Dismissed"]).optional(),
  notes: z.string().trim().max(2000).optional(),
});

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Pembaruan backlog tidak valid" }, { status: 400 });
    }
    const db = getDb();
    const existing = db
      .prepare("SELECT id, status, notes FROM trend_backlog WHERE id = ?")
      .get(id) as { id: string; status: string; notes: string } | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Item backlog tidak ditemukan" }, { status: 404 });
    }
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE trend_backlog SET status = ?, notes = ?, updated_at = ? WHERE id = ?"
    ).run(
      parsed.data.status ?? existing.status,
      parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
      now,
      id
    );
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("Update trend backlog error:", error);
    return NextResponse.json({ error: "Gagal memperbarui item backlog." }, { status: 500 });
  }
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const res = db.prepare("DELETE FROM trend_backlog WHERE id = ?").run(id);
    if (res.changes === 0) {
      return NextResponse.json({ error: "Item backlog tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete trend backlog error:", error);
    return NextResponse.json({ error: "Gagal menghapus item backlog." }, { status: 500 });
  }
}

export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
