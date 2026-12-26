import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb, logAudit } from "@/lib/db/sqlite";
import { listManuscripts } from "@/lib/db/queries";

async function handleGet() {
  const db = getDb();
  const profiles = db
    .prepare("SELECT * FROM index_profiles ORDER BY id ASC")
    .all();
  const snapshots = db
    .prepare(
      "SELECT * FROM index_snapshots ORDER BY recorded_date ASC, created_at ASC LIMIT 60"
    )
    .all();

  const manuscripts = listManuscripts();
  const published = manuscripts.filter((m) => m.manuscript_status === "Published");
  const missingDoi = published.filter((m) => !m.doi);
  const missingScopusTag = published.filter(
    (m) => !m.indexing.some((i) => i.toLowerCase().includes("scopus"))
  );

  return NextResponse.json({
    profiles,
    snapshots,
    apiStatus: {
      scopusApiConfigured: Boolean(process.env.SCOPUS_API_KEY?.trim()),
      serpApiConfigured: Boolean(process.env.SERPAPI_API_KEY?.trim()),
      sintaApiConfigured: Boolean(
        process.env.SINTA_API_URL?.trim() && process.env.SINTA_API_TOKEN?.trim()
      ),
      openAlexReady: true,
    },
    crossIndexAudit: {
      totalPublishedLocal: published.length,
      missingDoiCount: missingDoi.length,
      missingScopusVerification: missingScopusTag.length,
      items: published.map((m) => ({
        id: m.id,
        title: m.title,
        doi: m.doi,
        journal: m.target_journal_name,
        indexing: m.indexing,
        is_demo: m.is_demo,
      })),
    },
  });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "sync_live" | "save_snapshot";
      platform: "Scopus" | "Google Scholar" | "SINTA" | "ORCID / OpenAlex";
      external_id?: string;
      profile_url?: string;
      documents_count?: number;
      citations_count?: number;
      h_index?: number;
      i10_index?: number;
      sinta_score_overall?: number | null;
      sinta_score_3yr?: number | null;
      sinta_cluster?: string | null;
      source_note?: string;
    };

    const db = getDb();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    if (body.action === "sync_live") {
      const extId = (body.external_id || "").trim();
      if (!extId) {
        return NextResponse.json(
          { error: `Enter your ${body.platform} ID before syncing.` },
          { status: 400 }
        );
      }

      if (body.platform === "ORCID / OpenAlex") {
        const res = await fetch(
          `https://api.openalex.org/authors/https://orcid.org/${encodeURIComponent(extId)}`,
          { headers: { "User-Agent": "ResearchOS/1.0" }, next: { revalidate: 0 } }
        );
        if (!res.ok) {
          return NextResponse.json(
            { error: `OpenAlex returned HTTP ${res.status} for ORCID ${extId}.` },
            { status: 502 }
          );
        }
        const author = (await res.json()) as {
          works_count?: number;
          cited_by_count?: number;
          summary_stats?: { h_index?: number; i10_index?: number };
          id?: string;
        };

        const docs = author.works_count ?? 0;
        const cites = author.cited_by_count ?? 0;
        const h = author.summary_stats?.h_index ?? 0;
        const i10 = author.summary_stats?.i10_index ?? 0;

        db.prepare(
          `UPDATE index_profiles SET
            external_id = ?, profile_url = ?, documents_count = ?, citations_count = ?,
            h_index = ?, i10_index = ?, sync_method = 'OpenAlex Public API', last_synced_at = ?, updated_at = ?
          WHERE platform = 'ORCID / OpenAlex'`
        ).run(extId, `https://orcid.org/${extId}`, docs, cites, h, i10, now, now);

        db.prepare(
          `INSERT INTO index_snapshots (id, platform, recorded_date, documents_count, citations_count, h_index, sinta_score_overall, source_note, created_at)
           VALUES (?, 'ORCID / OpenAlex', ?, ?, ?, ?, NULL, 'OpenAlex Live API', ?)`
        ).run(crypto.randomUUID(), today, docs, cites, h, now);

        logAudit("Indexing", extId, "Sync", `Synced ORCID / OpenAlex (${docs} works, ${cites} citations, h=${h})`);
        return NextResponse.json({ synced: true, platform: body.platform, docs, cites, h });
      }

      if (body.platform === "Scopus") {
        const apiKey = process.env.SCOPUS_API_KEY?.trim();
        if (!apiKey) {
          return NextResponse.json(
            {
              error:
                "SCOPUS_API_KEY is not configured in .env.local. Register a free developer key at dev.elsevier.com, or record a verified snapshot below.",
            },
            { status: 400 }
          );
        }
        const headers: Record<string, string> = {
          "X-ELS-APIKey": apiKey,
          Accept: "application/json",
        };
        if (process.env.SCOPUS_INST_TOKEN?.trim()) {
          headers["X-ELS-Insttoken"] = process.env.SCOPUS_INST_TOKEN.trim();
        }
        let docs = 0;
        let cites = 0;
        let h = 0;
        let syncMethod = "Elsevier Scopus API";

        const res = await fetch(
          `https://api.elsevier.com/content/author/author_id/${encodeURIComponent(extId)}?view=METRICS`,
          { headers, next: { revalidate: 0 } }
        );

        if (res.ok) {
          const data = (await res.json()) as {
            "author-retrieval-response"?: Array<{
              coredata?: {
                "document-count"?: string;
                "citation-count"?: string;
              };
              "h-index"?: string;
            }>;
          };
          const rec = data["author-retrieval-response"]?.[0];
          docs = Number(rec?.coredata?.["document-count"] || 0);
          cites = Number(rec?.coredata?.["citation-count"] || 0);
          h = Number(rec?.["h-index"] || 0);
        } else if (res.status === 401 || res.status === 403) {
          // Standard free Elsevier developer keys cannot access Author Retrieval METRICS without an institutional token;
          // fall back to Scopus Search API (AU-ID query) which works with standard developer keys.
          const searchRes = await fetch(
            `https://api.elsevier.com/content/search/scopus?query=AU-ID(${encodeURIComponent(extId)})&count=25`,
            { headers, next: { revalidate: 0 } }
          );
          if (!searchRes.ok) {
            return NextResponse.json(
              { error: `Elsevier Scopus API returned HTTP ${searchRes.status}. Verify API key and Author ID.` },
              { status: 502 }
            );
          }
          const searchData = (await searchRes.json()) as {
            "search-results"?: {
              "opensearch:totalResults"?: string;
              entry?: Array<{ "citedby-count"?: string; error?: string }>;
            };
          };
          const sr = searchData["search-results"];
          const entries = (sr?.entry || []).filter((e) => !e.error);
          const citeCounts = entries
            .map((e) => Number(e["citedby-count"] || 0))
            .filter((n) => Number.isFinite(n))
            .sort((a, b) => b - a);
          docs = Number(sr?.["opensearch:totalResults"] || entries.length || 0);
          cites = citeCounts.reduce((sum, n) => sum + n, 0);
          h = citeCounts.reduce((acc, c, idx) => (c >= idx + 1 ? idx + 1 : acc), 0);
          syncMethod = "Elsevier Scopus Search API";
        } else {
          return NextResponse.json(
            { error: `Elsevier Scopus API returned HTTP ${res.status}. Verify API key and Author ID.` },
            { status: 502 }
          );
        }

        db.prepare(
          `UPDATE index_profiles SET
            external_id = ?, profile_url = ?, documents_count = ?, citations_count = ?,
            h_index = ?, sync_method = ?, last_synced_at = ?, updated_at = ?
          WHERE platform = 'Scopus'`
        ).run(
          extId,
          `https://www.scopus.com/authid/detail.uri?authorId=${extId}`,
          docs,
          cites,
          h,
          syncMethod,
          now,
          now
        );

        db.prepare(
          `INSERT INTO index_snapshots (id, platform, recorded_date, documents_count, citations_count, h_index, sinta_score_overall, source_note, created_at)
           VALUES (?, 'Scopus', ?, ?, ?, ?, NULL, ?, ?)`
        ).run(crypto.randomUUID(), today, docs, cites, h, syncMethod, now);

        logAudit("Indexing", extId, "Sync", `Synced ${syncMethod} (${docs} docs, ${cites} citations, h=${h})`);
        return NextResponse.json({ synced: true, platform: "Scopus", syncMethod, docs, cites, h });
      }

      if (body.platform === "Google Scholar") {
        const serpKey = process.env.SERPAPI_API_KEY?.trim();
        if (!serpKey) {
          return NextResponse.json(
            {
              error:
                "SERPAPI_API_KEY is not configured in .env.local. Google Scholar has no official public API; set SERPAPI_API_KEY for automated sync, or record a verified snapshot / BibTeX import.",
            },
            { status: 400 }
          );
        }
        const res = await fetch(
          `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${encodeURIComponent(
            extId
          )}&api_key=${encodeURIComponent(serpKey)}`,
          { next: { revalidate: 0 } }
        );
        if (!res.ok) {
          return NextResponse.json(
            { error: `SerpAPI returned HTTP ${res.status}.` },
            { status: 502 }
          );
        }
        const data = (await res.json()) as {
          articles?: unknown[];
          cited_by?: {
            table?: Array<Record<string, { all?: number }>>;
          };
        };
        const table = data.cited_by?.table || [];
        const cites = table[0]?.citations?.all ?? 0;
        const h = table[1]?.h_index?.all ?? 0;
        const i10 = table[2]?.i10_index?.all ?? 0;
        const docs = data.articles?.length ?? 0;

        db.prepare(
          `UPDATE index_profiles SET
            external_id = ?, profile_url = ?, documents_count = ?, citations_count = ?,
            h_index = ?, i10_index = ?, sync_method = 'SerpAPI Scholar Author', last_synced_at = ?, updated_at = ?
          WHERE platform = 'Google Scholar'`
        ).run(
          extId,
          `https://scholar.google.com/citations?user=${extId}`,
          docs,
          cites,
          h,
          i10,
          now,
          now
        );

        db.prepare(
          `INSERT INTO index_snapshots (id, platform, recorded_date, documents_count, citations_count, h_index, sinta_score_overall, source_note, created_at)
           VALUES (?, 'Google Scholar', ?, ?, ?, ?, NULL, 'SerpAPI Live Sync', ?)`
        ).run(crypto.randomUUID(), today, docs, cites, h, now);

        logAudit("Indexing", extId, "Sync", `Synced Google Scholar via SerpAPI (${cites} citations, h=${h})`);
        return NextResponse.json({ synced: true, platform: "Google Scholar", docs, cites, h, i10 });
      }

      if (body.platform === "SINTA") {
        return NextResponse.json(
          {
            error:
              "SINTA Kemdikbudristek does not provide an open public REST API. Save your verified SINTA ID and score snapshot using the Snapshot form, or configure an institutional SINTA_API_URL.",
          },
          { status: 400 }
        );
      }
    }

    // Manual / verified snapshot update
    const profileUrl =
      body.profile_url ||
      (body.platform === "SINTA" && body.external_id
        ? `https://sinta.kemdikbud.go.id/authors/profile/${body.external_id}`
        : body.platform === "Scopus" && body.external_id
        ? `https://www.scopus.com/authid/detail.uri?authorId=${body.external_id}`
        : body.platform === "Google Scholar" && body.external_id
        ? `https://scholar.google.com/citations?user=${body.external_id}`
        : null);

    db.prepare(
      `UPDATE index_profiles SET
        external_id = ?, profile_url = ?, documents_count = ?, citations_count = ?,
        h_index = ?, i10_index = ?, sinta_score_overall = ?, sinta_score_3yr = ?,
        sinta_cluster = ?, sync_method = ?, last_synced_at = ?, updated_at = ?
      WHERE platform = ?`
    ).run(
      body.external_id || "",
      profileUrl,
      Number(body.documents_count || 0),
      Number(body.citations_count || 0),
      Number(body.h_index || 0),
      Number(body.i10_index || 0),
      body.sinta_score_overall ?? null,
      body.sinta_score_3yr ?? null,
      body.sinta_cluster || null,
      body.source_note || "Verified Snapshot",
      now,
      now,
      body.platform
    );

    db.prepare(
      `INSERT INTO index_snapshots (id, platform, recorded_date, documents_count, citations_count, h_index, sinta_score_overall, source_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      body.platform,
      today,
      Number(body.documents_count || 0),
      Number(body.citations_count || 0),
      Number(body.h_index || 0),
      body.sinta_score_overall ?? null,
      body.source_note || "Manual Verified Snapshot",
      now
    );

    logAudit(
      "Indexing",
      body.external_id || body.platform,
      "Snapshot",
      `Saved ${body.platform} metrics snapshot (docs: ${body.documents_count ?? 0}, citations: ${body.citations_count ?? 0})`
    );

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Indexing POST error:", error);
    return NextResponse.json(
      { error: "Failed to update indexing monitor" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
