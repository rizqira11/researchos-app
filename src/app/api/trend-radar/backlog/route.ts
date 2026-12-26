import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";

const saveBacklogSchema = z.object({
  opportunity_key: z.string().trim().min(2).max(200),
  domain_id: z.string().trim().min(2).max(64),
  domain_label: z.string().trim().min(2).max(100),
  title: z.string().trim().min(2).max(300),
  source_name: z.string().trim().min(2).max(64),
  source_url: z.string().trim().url().max(500),
  published_at: z.string().trim().min(4).max(40),
  total_score: z.number().int().min(0).max(100),
  notes: z.string().trim().max(2000).default(""),
  opportunity: z.record(z.string(), z.unknown()),
});

interface BacklogRow {
  id: string;
  opportunity_key: string;
  domain_id: string;
  domain_label: string;
  title: string;
  source_name: string;
  source_url: string;
  published_at: string;
  total_score: number;
  status: string;
  notes: string;
  opportunity_json: string;
  created_at: string;
  updated_at: string;
}

function mapRow(row: BacklogRow) {
  let opportunity: Record<string, unknown> = {};
  try {
    opportunity = JSON.parse(row.opportunity_json);
  } catch {
    opportunity = {};
  }
  return {
    id: row.id,
    opportunity_key: row.opportunity_key,
    domain_id: row.domain_id,
    domain_label: row.domain_label,
    title: row.title,
    source_name: row.source_name,
    source_url: row.source_url,
    published_at: row.published_at,
    total_score: row.total_score,
    status: row.status,
    notes: row.notes,
    opportunity,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function handleGet() {
  try {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM trend_backlog ORDER BY created_at DESC")
      .all() as unknown as BacklogRow[];
    return NextResponse.json({ items: rows.map(mapRow) });
  } catch (error) {
    console.error("List trend backlog error:", error);
    return NextResponse.json(
      { error: "Gagal memuat backlog ide riset." },
      { status: 500 }
    );
  }
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = saveBacklogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data ide backlog tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = new Date().toISOString();
    const existing = db
      .prepare("SELECT * FROM trend_backlog WHERE opportunity_key = ?")
      .get(parsed.data.opportunity_key) as unknown as BacklogRow | undefined;

    if (existing) {
      db.prepare(
        `UPDATE trend_backlog SET
          total_score = ?, notes = ?, opportunity_json = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        parsed.data.total_score,
        parsed.data.notes || existing.notes,
        JSON.stringify(parsed.data.opportunity),
        now,
        existing.id
      );
      const updated = db
        .prepare("SELECT * FROM trend_backlog WHERE id = ?")
        .get(existing.id) as unknown as BacklogRow;
      return NextResponse.json({ item: mapRow(updated), alreadySaved: true });
    }

    // Explicitly saves ONLY into trend_backlog — never auto-creates a research project.
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO trend_backlog (
        id, opportunity_key, domain_id, domain_label, title,
        source_name, source_url, published_at, total_score,
        status, notes, opportunity_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Saved', ?, ?, ?, ?)`
    ).run(
      id,
      parsed.data.opportunity_key,
      parsed.data.domain_id,
      parsed.data.domain_label,
      parsed.data.title,
      parsed.data.source_name,
      parsed.data.source_url,
      parsed.data.published_at,
      parsed.data.total_score,
      parsed.data.notes,
      JSON.stringify(parsed.data.opportunity),
      now,
      now
    );

    const created = db
      .prepare("SELECT * FROM trend_backlog WHERE id = ?")
      .get(id) as unknown as BacklogRow;
    return NextResponse.json({ item: mapRow(created), alreadySaved: false }, { status: 201 });
  } catch (error) {
    console.error("Save trend backlog error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan ide ke backlog." },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
