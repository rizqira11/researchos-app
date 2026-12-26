import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb, logAudit } from "@/lib/db/sqlite";
import { safeJsonParse } from "@/lib/utils";

async function handleGet() {
  const db = getDb();
  const conferences = db.prepare("SELECT * FROM conferences ORDER BY submission_deadline ASC").all();
  const costs = db.prepare("SELECT * FROM research_costs ORDER BY created_at DESC").all();
  const compliance = db.prepare("SELECT * FROM compliance_records ORDER BY updated_at DESC").all();
  const memory = db.prepare("SELECT * FROM research_memory ORDER BY created_at DESC").all();
  const references = db
    .prepare("SELECT * FROM references_items ORDER BY created_at DESC")
    .all()
    .map((r) => ({
      ...r,
      tags: safeJsonParse<string[]>(String(r.tags || "[]"), []),
    }));
  const auditLogs = db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50").all();

  return NextResponse.json({
    conferences,
    costs,
    compliance,
    memory,
    references,
    auditLogs,
    zoteroConfigured: Boolean(
      process.env.ZOTERO_API_KEY?.trim() && process.env.ZOTERO_USER_ID?.trim()
    ),
  });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const kind = String(body.kind || "");
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    if (kind === "conference") {
      db.prepare(
        `INSERT INTO conferences (id, manuscript_id, name, location, submission_deadline, conference_date, status, website, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        (body.manuscript_id as string) || null,
        String(body.name || "").trim(),
        String(body.location || ""),
        (body.submission_deadline as string) || null,
        (body.conference_date as string) || null,
        String(body.status || "Tracking"),
        (body.website as string) || null,
        now
      );
      logAudit("Conference", id, "Create", `Tracked conference ${String(body.name || "")}`);
      return NextResponse.json({ id }, { status: 201 });
    }

    if (kind === "cost") {
      db.prepare(
        `INSERT INTO research_costs (id, project_id, title, category, planned_amount, actual_amount, currency, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        (body.project_id as string) || null,
        String(body.title || "").trim(),
        String(body.category || "APC"),
        Number(body.planned_amount || 0),
        Number(body.actual_amount || 0),
        String(body.currency || "USD"),
        String(body.status || "Planned"),
        now
      );
      logAudit("Cost", id, "Create", `Added budget item ${String(body.title || "")}`);
      return NextResponse.json({ id }, { status: 201 });
    }

    if (kind === "compliance") {
      db.prepare(
        `INSERT INTO compliance_records (id, project_id, ethics_approval_no, consent_status, data_permission, repo_url, environment_spec, repro_status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        (body.project_id as string) || null,
        (body.ethics_approval_no as string) || null,
        String(body.consent_status || "Not Required"),
        String(body.data_permission || "Internal"),
        (body.repo_url as string) || null,
        String(body.environment_spec || ""),
        String(body.repro_status || "In Progress"),
        now
      );
      logAudit("Compliance", id, "Create", `Logged compliance & reproducibility record`);
      return NextResponse.json({ id }, { status: 201 });
    }

    if (kind === "memory") {
      db.prepare(
        `INSERT INTO research_memory (id, project_id, entry_type, title, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        (body.project_id as string) || null,
        String(body.entry_type || "Decision"),
        String(body.title || "").trim(),
        String(body.detail || "").trim(),
        now
      );
      logAudit("ResearchMemory", id, "Create", `Stored memory: ${String(body.title || "")}`);
      return NextResponse.json({ id }, { status: 201 });
    }

    if (kind === "reference") {
      db.prepare(
        `INSERT INTO references_items (id, title, authors, year, venue, doi, zotero_key, bibtex, tags, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
      ).run(
        id,
        String(body.title || "").trim(),
        String(body.authors || ""),
        body.year ? Number(body.year) : null,
        String(body.venue || ""),
        (body.doi as string) || null,
        String(body.bibtex || ""),
        JSON.stringify(Array.isArray(body.tags) ? body.tags : []),
        now
      );
      logAudit("Reference", id, "Create", `Saved reference ${String(body.title || "")}`);
      return NextResponse.json({ id }, { status: 201 });
    }

    if (kind === "zotero_sync") {
      const apiKey = process.env.ZOTERO_API_KEY?.trim();
      const userId = process.env.ZOTERO_USER_ID?.trim();
      if (!apiKey || !userId) {
        return NextResponse.json(
          {
            error:
              "ZOTERO_API_KEY and ZOTERO_USER_ID are not set in .env.local. Create a read key at zotero.org/settings/keys, or add references manually below.",
          },
          { status: 400 }
        );
      }
      const res = await fetch(
        `https://api.zotero.org/users/${encodeURIComponent(userId)}/items/top?limit=15&format=json`,
        {
          headers: { "Zotero-API-Key": apiKey },
          next: { revalidate: 0 },
        }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `Zotero API returned HTTP ${res.status}` },
          { status: 502 }
        );
      }
      const items = (await res.json()) as Array<{
        key: string;
        data?: {
          title?: string;
          date?: string;
          DOI?: string;
          publicationTitle?: string;
          creators?: Array<{ firstName?: string; lastName?: string }>;
        };
      }>;
      let count = 0;
      const insertRef = db.prepare(
        `INSERT OR IGNORE INTO references_items (id, title, authors, year, venue, doi, zotero_key, bibtex, tags, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, '', '["Zotero"]', ?)`
      );
      for (const item of items) {
        if (!item.data?.title) continue;
        const yearMatch = (item.data.date || "").match(/\d{4}/);
        const authors = (item.data.creators || [])
          .map((c) => `${c.firstName || ""} ${c.lastName || ""}`.trim())
          .filter(Boolean)
          .join(", ");
        insertRef.run(
          `zot-${item.key}`,
          item.data.title,
          authors,
          yearMatch ? Number(yearMatch[0]) : null,
          item.data.publicationTitle || "",
          item.data.DOI || null,
          item.key,
          now
        );
        count += 1;
      }
      logAudit("Zotero", userId, "Sync", `Imported ${count} top item(s) from Zotero Web API v3`);
      return NextResponse.json({ synced: count });
    }

    return NextResponse.json({ error: "Unsupported operations action" }, { status: 400 });
  } catch (error) {
    console.error("Operations POST error:", error);
    return NextResponse.json({ error: "Operations request failed" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
