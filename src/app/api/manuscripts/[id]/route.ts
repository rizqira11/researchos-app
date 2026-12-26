import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listManuscripts } from "@/lib/db/queries";

async function handleGet(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const manuscript = listManuscripts().find((m) => m.id === id);
  if (!manuscript) {
    return NextResponse.json({ error: "Manuscript not found" }, { status: 404 });
  }
  return NextResponse.json({ manuscript });
}

async function handlePatch(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = listManuscripts().find((m) => m.id === id);
    if (!existing) {
      return NextResponse.json({ error: "Manuscript not found" }, { status: 404 });
    }
    const body = (await req.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();

    let nextVersion = existing.version;
    let nextRevisions = existing.revision_history;
    if (typeof body.bump_version_summary === "string" && body.bump_version_summary.trim()) {
      nextVersion += 1;
      nextRevisions = [
        ...existing.revision_history,
        {
          version: nextVersion,
          date: now.slice(0, 10),
          summary: body.bump_version_summary.trim(),
        },
      ];
    }

    let nextComments = existing.reviewer_comments;
    if (body.add_reviewer_comment && typeof body.add_reviewer_comment === "object") {
      const c = body.add_reviewer_comment as {
        reviewer?: string;
        severity?: "Critical" | "Major" | "Minor";
        comment?: string;
      };
      if (c.comment && c.comment.trim()) {
        nextComments = [
          ...existing.reviewer_comments,
          {
            id: crypto.randomUUID(),
            reviewer: c.reviewer || "Reviewer",
            round: nextVersion,
            severity: c.severity || "Major",
            comment: c.comment.trim(),
            status: "Open",
          },
        ];
      }
    } else if (Array.isArray(body.reviewer_comments)) {
      nextComments = body.reviewer_comments as typeof existing.reviewer_comments;
    }

    const nextChecklist = Array.isArray(body.submission_checklist)
      ? body.submission_checklist
      : existing.submission_checklist;

    db.prepare(
      `UPDATE manuscripts SET
        title = ?, alternative_title = ?, abstract = ?, keywords = ?,
        authors = ?, corresponding_author = ?, manuscript_type = ?, manuscript_status = ?,
        target_journal_name = ?, target_publisher = ?, journal_quartile = ?,
        doi = ?, publication_url = ?, publication_date = ?, manuscript_id_external = ?,
        submission_date = ?, version = ?, revision_history = ?, reviewer_comments = ?,
        response_to_reviewer = ?, submission_checklist = ?, updated_at = ?
      WHERE id = ?`
    ).run(
      typeof body.title === "string" && body.title.trim() ? body.title.trim() : existing.title,
      body.alternative_title !== undefined
        ? (body.alternative_title as string | null)
        : existing.alternative_title,
      typeof body.abstract === "string" ? body.abstract : existing.abstract,
      Array.isArray(body.keywords)
        ? JSON.stringify(body.keywords)
        : JSON.stringify(existing.keywords),
      Array.isArray(body.authors)
        ? JSON.stringify(body.authors)
        : JSON.stringify(existing.authors),
      typeof body.corresponding_author === "string"
        ? body.corresponding_author
        : existing.corresponding_author,
      typeof body.manuscript_type === "string"
        ? body.manuscript_type
        : existing.manuscript_type,
      typeof body.manuscript_status === "string"
        ? body.manuscript_status
        : existing.manuscript_status,
      body.target_journal_name !== undefined
        ? (body.target_journal_name as string | null)
        : existing.target_journal_name,
      body.target_publisher !== undefined
        ? (body.target_publisher as string | null)
        : existing.target_publisher,
      body.journal_quartile !== undefined
        ? (body.journal_quartile as string | null)
        : existing.journal_quartile,
      body.doi !== undefined ? (body.doi as string | null) : existing.doi,
      body.publication_url !== undefined
        ? (body.publication_url as string | null)
        : existing.publication_url,
      body.publication_date !== undefined
        ? (body.publication_date as string | null)
        : existing.publication_date,
      body.manuscript_id_external !== undefined
        ? (body.manuscript_id_external as string | null)
        : existing.manuscript_id_external,
      body.submission_date !== undefined
        ? (body.submission_date as string | null)
        : existing.submission_date,
      nextVersion,
      JSON.stringify(nextRevisions),
      JSON.stringify(nextComments),
      typeof body.response_to_reviewer === "string"
        ? body.response_to_reviewer
        : existing.response_to_reviewer,
      JSON.stringify(nextChecklist),
      now,
      id
    );

    const updated = listManuscripts().find((m) => m.id === id);
    return NextResponse.json({ manuscript: updated });
  } catch (error) {
    console.error("Update manuscript error:", error);
    return NextResponse.json(
      { error: "Failed to update manuscript" },
      { status: 500 }
    );
  }
}

async function handleDelete(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  db.prepare("UPDATE manuscripts SET deleted_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    id
  );
  return NextResponse.json({ deleted: true });
}

export const GET = ownerRoute(handleGet);
export const PATCH = ownerRoute(handlePatch);
export const DELETE = ownerRoute(handleDelete);
