import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      source?: "openalex_orcid" | "bibtex_import";
      orcidId?: string;
      bibtex?: string;
    };

    const db = getDb();
    const now = new Date().toISOString();

    if (body.source === "bibtex_import") {
      const raw = (body.bibtex || "").trim();
      if (!raw) {
        return NextResponse.json(
          { error: "Paste valid BibTeX entries exported from Google Scholar or Zotero." },
          { status: 400 }
        );
      }

      const entries = raw.split(/@\w+\s*\{/).slice(1);
      let imported = 0;
      const insertMs = db.prepare(
        `INSERT INTO manuscripts (
          id, project_id, title, abstract, keywords, authors, corresponding_author,
          manuscript_type, manuscript_status, target_journal_name, doi, publication_date,
          is_demo, created_at, updated_at
        ) VALUES (?, NULL, ?, '', '[]', ?, '', 'Published Paper', 'Published', ?, ?, ?, 0, ?, ?)`
      );

      for (const entry of entries) {
        const titleMatch = entry.match(/title\s*=\s*[{"]([^}"]+)[}"]/i);
        if (!titleMatch) continue;
        const journalMatch = entry.match(/(?:journal|booktitle)\s*=\s*[{"]([^}"]+)[}"]/i);
        const yearMatch = entry.match(/year\s*=\s*[{"]?(\d{4})[}"]?/i);
        const doiMatch = entry.match(/doi\s*=\s*[{"]([^}"]+)[}"]/i);
        const authorMatch = entry.match(/author\s*=\s*[{"]([^}"]+)[}"]/i);

        insertMs.run(
          crypto.randomUUID(),
          titleMatch[1].trim(),
          JSON.stringify(
            authorMatch
              ? authorMatch[1].split(/\s+and\s+/i).map((a) => a.trim())
              : []
          ),
          journalMatch ? journalMatch[1].trim() : null,
          doiMatch ? doiMatch[1].trim() : null,
          yearMatch ? `${yearMatch[1]}-01-01` : null,
          now,
          now
        );
        imported += 1;
      }

      db.prepare(
        `INSERT INTO external_sync_logs (id, source, sync_type, sync_status, records_processed, error_message, synced_at)
         VALUES (?, 'BibTeX Import', 'Scholar/Reference Import', 'Success', ?, NULL, ?)`
      ).run(crypto.randomUUID(), imported, now);

      return NextResponse.json({
        imported,
        message: `Imported ${imported} publication record(s) from BibTeX.`,
      });
    }

    // Official ORCID + OpenAlex lookup
    const orcid = (body.orcidId || "").trim();
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcid)) {
      return NextResponse.json(
        { error: "Enter a valid ORCID iD (e.g. 0000-0002-1825-0097)." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://api.openalex.org/authors/https://orcid.org/${encodeURIComponent(orcid)}`,
      { headers: { "User-Agent": "ResearchOS/1.0" }, next: { revalidate: 0 } }
    );

    if (!res.ok) {
      db.prepare(
        `INSERT INTO external_sync_logs (id, source, sync_type, sync_status, records_processed, error_message, synced_at)
         VALUES (?, 'OpenAlex / ORCID', 'Author Sync', 'Failed', 0, ?, ?)`
      ).run(crypto.randomUUID(), `HTTP ${res.status}`, now);
      return NextResponse.json(
        { error: `OpenAlex author lookup returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const author = (await res.json()) as {
      display_name?: string;
      cited_by_count?: number;
      summary_stats?: { h_index?: number };
      last_known_institutions?: Array<{ display_name: string }>;
    };

    db.prepare(
      `UPDATE profiles SET
        orcid_id = ?,
        full_name = CASE WHEN ? != '' THEN ? ELSE full_name END,
        institution = CASE WHEN ? != '' THEN ? ELSE institution END,
        total_citations = COALESCE(?, total_citations),
        h_index = COALESCE(?, h_index),
        updated_at = ?
      WHERE id = 'local-user'`
    ).run(
      orcid,
      author.display_name || "",
      author.display_name || "",
      author.last_known_institutions?.[0]?.display_name || "",
      author.last_known_institutions?.[0]?.display_name || "",
      typeof author.cited_by_count === "number" ? author.cited_by_count : null,
      typeof author.summary_stats?.h_index === "number"
        ? author.summary_stats.h_index
        : null,
      now
    );

    db.prepare(
      `INSERT INTO external_sync_logs (id, source, sync_type, sync_status, records_processed, error_message, synced_at)
       VALUES (?, 'OpenAlex / ORCID', 'Author Sync', 'Success', 1, NULL, ?)`
    ).run(crypto.randomUUID(), now);

    return NextResponse.json({
      synced: true,
      author: {
        name: author.display_name,
        citations: author.cited_by_count,
        h_index: author.summary_stats?.h_index,
        institution: author.last_known_institutions?.[0]?.display_name,
      },
    });
  } catch (error) {
    console.error("Profile sync error:", error);
    return NextResponse.json(
      { error: "External sync failed. Check connectivity and try again." },
      { status: 502 }
    );
  }
}

export const POST = ownerRoute(handlePost);
