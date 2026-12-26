import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listExperiments } from "@/lib/db/queries";
import { experimentSchema } from "@/lib/validators";

async function handleGet() {
  return NextResponse.json({ experiments: listExperiments() });
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = experimentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const count = (
      db.prepare("SELECT COUNT(*) as cnt FROM experiments").get() as { cnt: number }
    ).cnt;
    const code = `EXP-${String(count + 1).padStart(2, "0")}`;

    db.prepare(
      `INSERT INTO experiments (
        id, project_id, dataset_id, experiment_code, experiment_name, model_name,
        configuration, training_parameters, metrics, results, notes, experiment_date,
        artifact_url, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.dataset_id || null,
      code,
      parsed.data.experiment_name,
      parsed.data.model_name,
      JSON.stringify(parsed.data.configuration),
      JSON.stringify(parsed.data.training_parameters),
      JSON.stringify(parsed.data.metrics),
      parsed.data.results,
      parsed.data.notes,
      parsed.data.experiment_date || now.slice(0, 10),
      parsed.data.artifact_url || null,
      now
    );

    return NextResponse.json(
      { experiment: listExperiments().find((e) => e.id === id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create experiment error:", error);
    return NextResponse.json({ error: "Failed to save experiment" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
