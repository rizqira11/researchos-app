import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listSubmissions } from "@/lib/db/queries";
import { submissionSchema } from "@/lib/validators";

async function handleGet() {
  try {
    return NextResponse.json({ submissions: listSubmissions() });
  } catch (error) {
    console.error("List submissions error:", error);
    return NextResponse.json(
      { error: "Failed to fetch submissions" },
      { status: 500 }
    );
  }
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const eventId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO submissions (
        id, manuscript_id, journal_id, journal_name, submission_round,
        manuscript_id_external, submission_date, current_status, decision_date,
        revision_deadline, notes, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 0, ?, ?)`
    ).run(
      id,
      parsed.data.manuscript_id,
      parsed.data.journal_id || null,
      parsed.data.journal_name,
      parsed.data.submission_round,
      parsed.data.manuscript_id_external || null,
      parsed.data.submission_date,
      parsed.data.current_status,
      parsed.data.revision_deadline || null,
      parsed.data.notes,
      now,
      now
    );

    db.prepare(
      `INSERT INTO submission_events (
        id, submission_id, event_type, previous_status, new_status,
        event_date, description, attachment_url, created_at
      ) VALUES (?, ?, 'Submission Created', NULL, ?, ?, ?, NULL, ?)`
    ).run(
      eventId,
      id,
      parsed.data.current_status,
      parsed.data.submission_date,
      parsed.data.notes || `Submitted to ${parsed.data.journal_name}`,
      now
    );

    // Sync parent manuscript status and journal target without overwriting history
    db.prepare(
      `UPDATE manuscripts SET manuscript_status = ?, target_journal_name = ?, submission_date = ?, manuscript_id_external = COALESCE(?, manuscript_id_external), updated_at = ? WHERE id = ?`
    ).run(
      parsed.data.current_status,
      parsed.data.journal_name,
      parsed.data.submission_date,
      parsed.data.manuscript_id_external || null,
      now,
      parsed.data.manuscript_id
    );

    const created = listSubmissions().find((s) => s.id === id);
    return NextResponse.json({ submission: created }, { status: 201 });
  } catch (error) {
    console.error("Create submission error:", error);
    return NextResponse.json(
      { error: "Failed to record submission" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
