import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listProjects } from "@/lib/db/queries";
import { projectSchema } from "@/lib/validators";

async function handleGet() {
  try {
    return NextResponse.json({ projects: listProjects() });
  } catch (error) {
    console.error("List projects error:", error);
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const existingCount = (
      db.prepare("SELECT COUNT(*) as cnt FROM research_projects").get() as {
        cnt: number;
      }
    ).cnt;
    const code =
      parsed.data.project_code?.trim() ||
      `RES-${new Date().getFullYear()}-${String(existingCount + 1).padStart(2, "0")}`;

    db.prepare(
      `INSERT INTO research_projects (
        id, project_code, title, abstract, background, research_problem, research_gap,
        novelty, objectives, research_questions, methodology, domain, keywords,
        related_publications, research_team, target_journal, logbook_notes, status,
        priority, start_date, target_date, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      code,
      parsed.data.title,
      parsed.data.abstract,
      parsed.data.background,
      parsed.data.research_problem,
      parsed.data.research_gap,
      parsed.data.novelty,
      parsed.data.objectives,
      parsed.data.research_questions,
      parsed.data.methodology,
      parsed.data.domain,
      JSON.stringify(parsed.data.keywords),
      JSON.stringify(parsed.data.related_publications),
      JSON.stringify(parsed.data.research_team),
      parsed.data.target_journal,
      JSON.stringify([]),
      parsed.data.status,
      parsed.data.priority,
      parsed.data.start_date || null,
      parsed.data.target_date || null,
      now,
      now
    );

    const created = listProjects().find((p) => p.id === id);
    return NextResponse.json({ project: created }, { status: 201 });
  } catch (error) {
    console.error("Create project error:", error);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
