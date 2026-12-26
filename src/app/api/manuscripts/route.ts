import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listManuscripts } from "@/lib/db/queries";
import { manuscriptSchema } from "@/lib/validators";

async function handleGet() {
  try {
    return NextResponse.json({ manuscripts: listManuscripts() });
  } catch (error) {
    console.error("List manuscripts error:", error);
    return NextResponse.json(
      { error: "Failed to fetch manuscripts" },
      { status: 500 }
    );
  }
}

async function handlePost(req: Request) {
  try {
    const body = await req.json();
    const parsed = manuscriptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const defaultChecklist = [
      { id: crypto.randomUUID(), label: "Verify abstract word count and keywords", checked: false },
      { id: crypto.randomUUID(), label: "Confirm author affiliations and ORCID", checked: false },
      { id: crypto.randomUUID(), label: "Review target journal formatting guidelines", checked: false },
    ];

    db.prepare(
      `INSERT INTO manuscripts (
        id, project_id, title, alternative_title, abstract, keywords, authors,
        corresponding_author, manuscript_type, manuscript_status, target_journal_id,
        target_journal_name, target_publisher, journal_quartile, indexing, submission_date,
        manuscript_id_external, doi, publication_url, publication_date, apc_amount,
        currency, version, revision_history, reviewer_comments, response_to_reviewer,
        submission_checklist, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, '[]', '', ?, 0, ?, ?)`
    ).run(
      id,
      parsed.data.project_id || null,
      parsed.data.title,
      parsed.data.alternative_title || null,
      parsed.data.abstract,
      JSON.stringify(parsed.data.keywords),
      JSON.stringify(parsed.data.authors),
      parsed.data.corresponding_author,
      parsed.data.manuscript_type,
      parsed.data.manuscript_status,
      parsed.data.target_journal_id || null,
      parsed.data.target_journal_name || null,
      parsed.data.target_publisher || null,
      parsed.data.journal_quartile || null,
      JSON.stringify(parsed.data.indexing),
      parsed.data.submission_date || null,
      parsed.data.manuscript_id_external || null,
      parsed.data.doi || null,
      parsed.data.publication_url || null,
      parsed.data.publication_date || null,
      parsed.data.apc_amount ?? null,
      parsed.data.currency,
      JSON.stringify([{ version: 1, date: now.slice(0, 10), summary: "Initial manuscript record" }]),
      JSON.stringify(defaultChecklist),
      now,
      now
    );

    if (
      body.uploaded_file &&
      typeof body.uploaded_file === "object" &&
      body.uploaded_file.storage_path
    ) {
      db.prepare(
        `INSERT INTO documents (
          id, project_id, manuscript_id, document_name, document_type,
          storage_path, version, extracted_text, is_demo, created_at
        ) VALUES (?, ?, ?, ?, 'Manuscript File', ?, 1, ?, 0, ?)`
      ).run(
        crypto.randomUUID(),
        parsed.data.project_id || null,
        id,
        String(body.uploaded_file.document_name || "manuscript"),
        String(body.uploaded_file.storage_path),
        String(body.uploaded_file.extracted_text || "").slice(0, 12000),
        now
      );
    }

    const created = listManuscripts().find((m) => m.id === id);
    return NextResponse.json({ manuscript: created }, { status: 201 });
  } catch (error) {
    console.error("Create manuscript error:", error);
    return NextResponse.json(
      { error: "Failed to create manuscript" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
