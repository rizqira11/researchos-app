import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb, logAudit } from "@/lib/db/sqlite";
import { safeJsonParse } from "@/lib/utils";

async function handleGet() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM collaborators ORDER BY created_at DESC").all();
  const collaborators = rows.map((r) => ({
    id: String(r.id),
    full_name: String(r.full_name),
    institution: String(r.institution || ""),
    country: String(r.country || ""),
    orcid_id: r.orcid_id ? String(r.orcid_id) : null,
    openalex_id: r.openalex_id ? String(r.openalex_id) : null,
    interests: safeJsonParse<string[]>(String(r.interests || "[]"), []),
    relationship: String(r.relationship || "Potential"),
    notes: String(r.notes || ""),
    source_url: r.source_url ? String(r.source_url) : null,
    created_at: String(r.created_at),
  }));
  return NextResponse.json({ collaborators });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "discover";
      query?: string;
      full_name?: string;
      institution?: string;
      country?: string;
      orcid_id?: string | null;
      openalex_id?: string | null;
      interests?: string[];
      relationship?: string;
      notes?: string;
      source_url?: string | null;
    };

    if (body.action === "discover") {
      const q = (body.query || "").trim();
      if (q.length < 2) {
        return NextResponse.json(
          { error: "Enter a researcher name or topic keyword to search OpenAlex." },
          { status: 400 }
        );
      }

      const res = await fetch(
        `https://api.openalex.org/authors?search=${encodeURIComponent(q)}&per-page=8`,
        { headers: { "User-Agent": "ResearchOS/1.0" }, next: { revalidate: 0 } }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `OpenAlex Authors API returned HTTP ${res.status}` },
          { status: 502 }
        );
      }
      const data = (await res.json()) as {
        results?: Array<{
          id: string;
          display_name: string;
          orcid?: string | null;
          works_count?: number;
          cited_by_count?: number;
          last_known_institutions?: Array<{
            display_name?: string;
            country_code?: string;
          }>;
          topics?: Array<{ display_name?: string }>;
        }>;
      };

      const candidates = (data.results || []).map((a) => ({
        openalex_id: a.id,
        full_name: a.display_name,
        orcid_id: a.orcid ? a.orcid.replace("https://orcid.org/", "") : null,
        institution: a.last_known_institutions?.[0]?.display_name || "Institution not listed",
        country: a.last_known_institutions?.[0]?.country_code || "",
        works_count: a.works_count ?? 0,
        cited_by_count: a.cited_by_count ?? 0,
        interests: (a.topics || [])
          .slice(0, 4)
          .map((t) => t.display_name)
          .filter(Boolean) as string[],
        source_url: a.id,
      }));

      return NextResponse.json({
        source: "OpenAlex Public Authors API",
        candidates,
      });
    }

    if (!body.full_name?.trim()) {
      return NextResponse.json(
        { error: "Collaborator name is required" },
        { status: 400 }
      );
    }
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO collaborators (
        id, full_name, institution, country, orcid_id, openalex_id, interests,
        relationship, notes, source_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      body.full_name.trim(),
      body.institution || "",
      body.country || "",
      body.orcid_id || null,
      body.openalex_id || null,
      JSON.stringify(body.interests || []),
      body.relationship || "Potential",
      body.notes || "",
      body.source_url || null,
      now
    );

    logAudit("Collaborator", id, "Create", `Added collaborator ${body.full_name.trim()}`);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Collaborators API error:", error);
    return NextResponse.json({ error: "Collaborators request failed" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
