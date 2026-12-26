import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listGoals, listMilestones, listTasks } from "@/lib/db/queries";
import { goalSchema, milestoneSchema } from "@/lib/validators";

async function handleGet() {
  return NextResponse.json({
    goals: listGoals(),
    milestones: listMilestones(),
    tasks: listTasks(),
  });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();

    if (body.kind === "goal") {
      const parsed = goalSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO research_goals (
          id, title, pillar, goal_type, target_value, current_value, start_date, target_date, status, is_demo, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        id,
        parsed.data.title,
        parsed.data.pillar,
        parsed.data.goal_type,
        parsed.data.target_value,
        parsed.data.current_value,
        parsed.data.start_date || null,
        parsed.data.target_date || null,
        parsed.data.status,
        now
      );
      return NextResponse.json(
        { goal: listGoals().find((g) => g.id === id) },
        { status: 201 }
      );
    }

    if (body.kind === "bulk_milestones" && Array.isArray(body.items)) {
      const createdIds: string[] = [];
      const stmt = db.prepare(
        `INSERT INTO roadmap_milestones (
          id, project_id, goal_id, quarter, title, description, expected_output,
          start_date, due_date, status, is_demo, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      );
      for (const item of body.items) {
        const parsed = milestoneSchema.safeParse(item);
        if (parsed.success) {
          const id = crypto.randomUUID();
          stmt.run(
            id,
            parsed.data.project_id || null,
            parsed.data.goal_id || null,
            parsed.data.quarter,
            parsed.data.title,
            parsed.data.description,
            parsed.data.expected_output,
            parsed.data.start_date || null,
            parsed.data.due_date || null,
            parsed.data.status,
            now
          );
          createdIds.push(id);
        }
      }
      return NextResponse.json({ createdCount: createdIds.length }, { status: 201 });
    }

    const parsed = milestoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO roadmap_milestones (
        id, project_id, goal_id, quarter, title, description, expected_output,
        start_date, due_date, status, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.goal_id || null,
      parsed.data.quarter,
      parsed.data.title,
      parsed.data.description,
      parsed.data.expected_output,
      parsed.data.start_date || null,
      parsed.data.due_date || null,
      parsed.data.status,
      now
    );

    return NextResponse.json(
      { milestone: listMilestones().find((m) => m.id === id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Roadmap POST error:", error);
    return NextResponse.json(
      { error: "Failed to save roadmap entry" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
