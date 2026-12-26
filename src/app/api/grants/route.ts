import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb, logAudit } from "@/lib/db/sqlite";

async function handleGet() {
  const db = getDb();
  const grants = db
    .prepare("SELECT * FROM grants ORDER BY deadline ASC, created_at DESC")
    .all();
  return NextResponse.json({ grants });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      project_id?: string | null;
      title?: string;
      funder?: string;
      scheme?: string;
      deadline?: string | null;
      max_budget?: number | null;
      planned_budget?: number | null;
      currency?: string;
      eligibility_notes?: string;
      status?: string;
      proposal_summary?: string;
    };

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Grant title is required" }, { status: 400 });
    }

    const db = getDb();
    const cleanTitle = body.title.trim();
    const cleanFunder = (body.funder || "").trim();
    const existing = db
      .prepare(
        "SELECT id FROM grants WHERE LOWER(TRIM(title)) = LOWER(?) AND LOWER(TRIM(funder)) = LOWER(?) LIMIT 1"
      )
      .get(cleanTitle, cleanFunder) as { id: string } | undefined;
    if (existing) {
      return NextResponse.json({ id: existing.id, skipped: true }, { status: 200 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO grants (
        id, project_id, title, funder, scheme, deadline, max_budget, planned_budget,
        currency, eligibility_notes, status, proposal_summary, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      body.project_id || null,
      body.title.trim(),
      body.funder || "",
      body.scheme || "",
      body.deadline || null,
      body.max_budget ?? null,
      body.planned_budget ?? null,
      body.currency || "IDR",
      body.eligibility_notes || "",
      body.status || "Radar",
      body.proposal_summary || "",
      now
    );

    logAudit("Grant", id, "Create", `Tracked grant opportunity: ${body.title.trim()}`);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Create grant error:", error);
    return NextResponse.json({ error: "Failed to save grant" }, { status: 500 });
  }
}

async function handlePatch(req: Request) {
  const body = (await req.json()) as {
    id?: string;
    status?: string;
    proposal_summary?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Grant id required" }, { status: 400 });
  }
  const db = getDb();
  if (body.status) {
    db.prepare("UPDATE grants SET status = ? WHERE id = ?").run(body.status, body.id);
  }
  if (typeof body.proposal_summary === "string") {
    db.prepare("UPDATE grants SET proposal_summary = ? WHERE id = ?").run(
      body.proposal_summary,
      body.id
    );
  }
  logAudit("Grant", body.id, "Update", `Updated grant status to ${body.status || "draft"}`);
  return NextResponse.json({ updated: true });
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
export const PATCH = ownerRoute(handlePatch);
