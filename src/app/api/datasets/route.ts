import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listDatasets } from "@/lib/db/queries";
import { datasetSchema } from "@/lib/validators";

async function handleGet() {
  return NextResponse.json({ datasets: listDatasets() });
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = datasetSchema.safeParse(body);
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
      `INSERT INTO research_datasets (
        id, project_id, dataset_name, description, source, format, record_count,
        collection_method, collection_date, license, repository_url, privacy_level, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.dataset_name,
      parsed.data.description,
      parsed.data.source,
      parsed.data.format,
      parsed.data.record_count ?? null,
      parsed.data.collection_method,
      parsed.data.collection_date || null,
      parsed.data.license,
      parsed.data.repository_url || null,
      parsed.data.privacy_level,
      now
    );

    return NextResponse.json(
      { dataset: listDatasets().find((d) => d.id === id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create dataset error:", error);
    return NextResponse.json({ error: "Failed to save dataset" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
