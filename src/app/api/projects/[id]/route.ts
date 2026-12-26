import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { getProjectById } from "@/lib/db/queries";

async function handleGet(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const project = getProjectById(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ project });
}

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = getProjectById(id);
    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const body = (await req.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();

    let nextLogbook = existing.logbook_notes;
    if (body.add_logbook_note && typeof body.add_logbook_note === "object") {
      const entry = body.add_logbook_note as { note?: string; type?: "Note" | "Experiment" | "Decision" };
      if (entry.note && entry.note.trim()) {
        nextLogbook = [
          {
            id: crypto.randomUUID(),
            date: new Date().toISOString().slice(0, 10),
            note: entry.note.trim(),
            type: entry.type || "Note",
          },
          ...existing.logbook_notes,
        ];
      }
    }

    db.prepare(
      `UPDATE research_projects SET
        title = ?, abstract = ?, background = ?, research_problem = ?, research_gap = ?,
        novelty = ?, objectives = ?, research_questions = ?, methodology = ?, domain = ?,
        keywords = ?, target_journal = ?, status = ?, priority = ?, start_date = ?,
        target_date = ?, logbook_notes = ?, updated_at = ?
      WHERE id = ?`
    ).run(
      typeof body.title === "string" ? body.title.trim() : existing.title,
      typeof body.abstract === "string" ? body.abstract : existing.abstract,
      typeof body.background === "string" ? body.background : existing.background,
      typeof body.research_problem === "string"
        ? body.research_problem
        : existing.research_problem,
      typeof body.research_gap === "string" ? body.research_gap : existing.research_gap,
      typeof body.novelty === "string" ? body.novelty : existing.novelty,
      typeof body.objectives === "string" ? body.objectives : existing.objectives,
      typeof body.research_questions === "string"
        ? body.research_questions
        : existing.research_questions,
      typeof body.methodology === "string" ? body.methodology : existing.methodology,
      typeof body.domain === "string" ? body.domain : existing.domain,
      Array.isArray(body.keywords)
        ? JSON.stringify(body.keywords)
        : JSON.stringify(existing.keywords),
      typeof body.target_journal === "string"
        ? body.target_journal
        : existing.target_journal,
      typeof body.status === "string" ? body.status : existing.status,
      typeof body.priority === "string" ? body.priority : existing.priority,
      body.start_date !== undefined ? (body.start_date as string | null) : existing.start_date,
      body.target_date !== undefined ? (body.target_date as string | null) : existing.target_date,
      JSON.stringify(nextLogbook),
      now,
      id
    );

    return NextResponse.json({ project: getProjectById(id) });
  } catch (error) {
    console.error("Update project error:", error);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE research_projects SET deleted_at = ? WHERE id = ?").run(now, id);
  return NextResponse.json({ deleted: true });
}

export const GET = ownerRoute(handleGet);
export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
