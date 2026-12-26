import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listDocuments } from "@/lib/db/queries";

async function handleGet() {
  return NextResponse.json({ documents: listDocuments() });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      project_id?: string | null;
      manuscript_id?: string | null;
      document_name?: string;
      document_type?: string;
      extracted_text?: string;
    };

    if (!body.document_name || !body.document_name.trim()) {
      return NextResponse.json(
        { error: "Document name is required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO documents (
        id, project_id, manuscript_id, document_name, document_type,
        storage_path, version, extracted_text, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?)`
    ).run(
      id,
      body.project_id || null,
      body.manuscript_id || null,
      body.document_name.trim(),
      body.document_type || "Research Note",
      `local://documents/${id}`,
      (body.extracted_text || "").trim(),
      now
    );

    const created = listDocuments().find((d) => d.id === id);
    return NextResponse.json(
      { document: created },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create document error:", error);
    return NextResponse.json(
      { error: "Failed to save document" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
