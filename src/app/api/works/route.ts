import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listWorks } from "@/lib/db/queries";
import { workSchema } from "@/lib/validators";

async function handleGet() {
  return NextResponse.json({ works: listWorks() });
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = workSchema.safeParse(body);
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
      `INSERT INTO intellectual_properties (
        id, project_id, title, category, description, creators, ownership, creation_date,
        registration_status, registration_number, registration_date, certificate_url,
        commercialization_status, estimated_value, license, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.title,
      parsed.data.category,
      parsed.data.description,
      JSON.stringify(parsed.data.creators),
      parsed.data.ownership,
      parsed.data.creation_date || null,
      parsed.data.registration_status,
      parsed.data.registration_number || null,
      parsed.data.registration_date || null,
      parsed.data.certificate_url || null,
      parsed.data.commercialization_status,
      parsed.data.estimated_value || null,
      parsed.data.license || null,
      now,
      now
    );

    return NextResponse.json(
      { work: listWorks().find((w) => w.id === id) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create work error:", error);
    return NextResponse.json({ error: "Failed to save work" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
