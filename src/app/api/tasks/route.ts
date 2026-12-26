import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listTasks } from "@/lib/db/queries";
import { taskSchema } from "@/lib/validators";

async function handleGet() {
  return NextResponse.json({ tasks: listTasks() });
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = taskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO research_tasks (
        id, project_id, manuscript_id, title, description, priority, status, due_date, completed_at, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.manuscript_id || null,
      parsed.data.title,
      parsed.data.description,
      parsed.data.priority,
      parsed.data.status,
      parsed.data.due_date || null,
      now
    );

    return NextResponse.json(
      { task: listTasks().find((t) => t.id === id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create task error:", error);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
