import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listSubmissions } from "@/lib/db/queries";
import { submissionEventPatchSchema } from "@/lib/validators";

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = listSubmissions().find((s) => s.id === id);
    if (!existing) {
      return NextResponse.json(
        { error: "Submission not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = submissionEventPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = new Date().toISOString();
    const eventId = crypto.randomUUID();

    // Append-only event record preserves complete submission history
    db.prepare(
      `INSERT INTO submission_events (
        id, submission_id, event_type, previous_status, new_status,
        event_date, description, attachment_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`
    ).run(
      eventId,
      id,
      parsed.data.event_type,
      existing.current_status,
      parsed.data.new_status,
      parsed.data.event_date,
      parsed.data.description || `Status changed from ${existing.current_status} to ${parsed.data.new_status}`,
      now
    );

    db.prepare(
      `UPDATE submissions SET current_status = ?, decision_date = COALESCE(?, decision_date), revision_deadline = COALESCE(?, revision_deadline), updated_at = ? WHERE id = ?`
    ).run(
      parsed.data.new_status,
      parsed.data.decision_date || null,
      parsed.data.revision_deadline || null,
      now,
      id
    );

    db.prepare(
      `UPDATE manuscripts SET manuscript_status = ?, updated_at = ? WHERE id = ?`
    ).run(parsed.data.new_status, now, existing.manuscript_id);

    const updated = listSubmissions().find((s) => s.id === id);
    return NextResponse.json({ submission: updated });
  } catch (error) {
    console.error("Update submission status error:", error);
    return NextResponse.json(
      { error: "Failed to update submission status" },
      { status: 500 }
    );
  }
}

export const PATCH = ownerRoute(handlePatch);
