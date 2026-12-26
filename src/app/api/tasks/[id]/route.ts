import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { listTasks } from "@/lib/db/queries";

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = listTasks().find((t) => t.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  const body = (await req.json()) as { status?: string; priority?: string };
  const nextStatus = body.status || existing.status;
  const completedAt = nextStatus === "Done" ? new Date().toISOString() : null;

  const db = getDb();
  db.prepare("UPDATE research_tasks SET status = ?, priority = ?, completed_at = ? WHERE id = ?").run(
    nextStatus,
    body.priority || existing.priority,
    completedAt,
    id
  );

  return NextResponse.json({ task: listTasks().find((t) => t.id === id) });
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  db.prepare("DELETE FROM research_tasks WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}

export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
