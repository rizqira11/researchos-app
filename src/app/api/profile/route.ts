import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { getProfile, listSyncLogs } from "@/lib/db/queries";

async function handleGet() {
  return NextResponse.json({
    profile: getProfile(),
    syncLogs: listSyncLogs(),
  });
}

async function handlePatch(req: Request) {
  try {
    const existing = getProfile();
    const body = (await req.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE profiles SET
        full_name = ?, email = ?, institution = ?, academic_position = ?,
        orcid_id = ?, scopus_author_id = ?, wos_researcher_id = ?, scholar_url = ?,
        institutional_url = ?, education = ?, awards = ?, certifications = ?,
        conferences = ?, editorial_roles = ?, research_interests = ?,
        total_citations = ?, h_index = ?, updated_at = ?
      WHERE id = 'local-user'`
    ).run(
      typeof body.full_name === "string" ? body.full_name : existing.full_name,
      typeof body.email === "string" ? body.email : existing.email,
      typeof body.institution === "string" ? body.institution : existing.institution,
      typeof body.academic_position === "string"
        ? body.academic_position
        : existing.academic_position,
      body.orcid_id !== undefined ? (body.orcid_id as string | null) : existing.orcid_id,
      body.scopus_author_id !== undefined
        ? (body.scopus_author_id as string | null)
        : existing.scopus_author_id,
      body.wos_researcher_id !== undefined
        ? (body.wos_researcher_id as string | null)
        : existing.wos_researcher_id,
      body.scholar_url !== undefined
        ? (body.scholar_url as string | null)
        : existing.scholar_url,
      body.institutional_url !== undefined
        ? (body.institutional_url as string | null)
        : existing.institutional_url,
      Array.isArray(body.education)
        ? JSON.stringify(body.education)
        : JSON.stringify(existing.education),
      Array.isArray(body.awards)
        ? JSON.stringify(body.awards)
        : JSON.stringify(existing.awards),
      Array.isArray(body.certifications)
        ? JSON.stringify(body.certifications)
        : JSON.stringify(existing.certifications),
      Array.isArray(body.conferences)
        ? JSON.stringify(body.conferences)
        : JSON.stringify(existing.conferences),
      Array.isArray(body.editorial_roles)
        ? JSON.stringify(body.editorial_roles)
        : JSON.stringify(existing.editorial_roles),
      Array.isArray(body.research_interests)
        ? JSON.stringify(body.research_interests)
        : JSON.stringify(existing.research_interests),
      typeof body.total_citations === "number"
        ? body.total_citations
        : existing.total_citations,
      typeof body.h_index === "number" ? body.h_index : existing.h_index,
      now
    );

    return NextResponse.json({ profile: getProfile() });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const PATCH = ownerRoute(handlePatch);
