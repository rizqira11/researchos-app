import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { listMilestones } from "@/lib/db/queries";

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = listMilestones().find((m) => m.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }
  const body = (await req.json()) as { status?: string };
  const db = getDb();
  db.prepare("UPDATE roadmap_milestones SET status = ? WHERE id = ?").run(
    body.status || existing.status,
    id
  );
  return NextResponse.json({
    milestone: listMilestones().find((m) => m.id === id),
  });
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  db.prepare("DELETE FROM roadmap_milestones WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}

export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
