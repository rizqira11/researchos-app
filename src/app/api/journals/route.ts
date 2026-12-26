import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listJournals } from "@/lib/db/queries";
import { journalSchema } from "@/lib/validators";

async function handleGet() {
  try {
    return NextResponse.json({ journals: listJournals() });
  } catch (error) {
    console.error("List journals error:", error);
    return NextResponse.json({ error: "Failed to fetch journals" }, { status: 500 });
  }
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();

    // Bulk CSV import (journal_name, publisher, issn, rank/quartile, access_model, apc)
    if (typeof body.bulkCsv === "string" && body.bulkCsv.trim()) {
      const lines = body.bulkCsv
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const insertStmt = db.prepare(
        `INSERT INTO journals (
          id, journal_name, publisher, issn, eissn, website, scope, article_types,
          methodologies, indexing_sources, quartile, quartile_year, access_model,
          apc, apc_currency, review_duration, publication_frequency, citation_metric,
          is_shortlisted, is_watchlisted, verification_status, predatory_flag,
          predatory_reason, verification_source, last_verified_at, is_demo
        ) VALUES (?, ?, ?, ?, NULL, NULL, ?, '["Original Research"]', '[]', ?, ?, NULL, ?, ?, 'USD', NULL, NULL, NULL, 0, 0, 'Partially Verified', 0, NULL, 'CSV Bulk Import', ?, 0)`
      );

      let imported = 0;
      for (const line of lines) {
        const cols = line.split(",").map((c) => c.trim());
        const name = cols[0];
        if (!name || name.toLowerCase() === "journal_name" || name.toLowerCase() === "name") {
          continue;
        }
        const publisher = cols[1] || "";
        const issn = cols[2] || null;
        const rank = cols[3] || "Unranked";
        const access =
          cols[4] === "Open Access" || cols[4] === "Subscription" || cols[4] === "Hybrid"
            ? cols[4]
            : "Hybrid";
        const apcVal = cols[5] && !Number.isNaN(Number(cols[5])) ? Number(cols[5]) : null;
        const indexing = rank.toUpperCase().startsWith("SINTA")
          ? ["SINTA"]
          : rank.toUpperCase().startsWith("Q")
          ? ["Scopus"]
          : [];

        insertStmt.run(
          crypto.randomUUID(),
          name,
          publisher,
          issn,
          cols[6] || "Imported via CSV list.",
          JSON.stringify(indexing),
          rank,
          access,
          apcVal,
          now
        );
        imported += 1;
      }

      return NextResponse.json({ imported }, { status: 201 });
    }

    const parsed = journalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const suspiciousKeywords = [
      "guaranteed acceptance",
      "24 hours",
      "48 hours",
      "72 hours",
      "pay to publish fast",
    ];
    const scopeLower = parsed.data.scope.toLowerCase();
    const autoPredatory =
      parsed.data.predatory_flag ||
      (!parsed.data.issn &&
        parsed.data.indexing_sources.length === 0 &&
        suspiciousKeywords.some((k) => scopeLower.includes(k)));

    db.prepare(
      `INSERT INTO journals (
        id, journal_name, publisher, issn, eissn, website, scope, article_types,
        methodologies, indexing_sources, quartile, quartile_year, access_model,
        apc, apc_currency, review_duration, publication_frequency, citation_metric,
        is_shortlisted, is_watchlisted, verification_status, predatory_flag,
        predatory_reason, verification_source, last_verified_at, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 0)`
    ).run(
      id,
      parsed.data.journal_name,
      parsed.data.publisher,
      parsed.data.issn || null,
      parsed.data.eissn || null,
      parsed.data.website || null,
      parsed.data.scope,
      JSON.stringify(parsed.data.article_types),
      JSON.stringify(parsed.data.methodologies),
      JSON.stringify(parsed.data.indexing_sources),
      parsed.data.quartile,
      parsed.data.quartile_year ?? null,
      parsed.data.access_model,
      parsed.data.apc ?? null,
      parsed.data.apc_currency,
      parsed.data.review_duration || null,
      parsed.data.publication_frequency || null,
      parsed.data.citation_metric || null,
      parsed.data.verification_status,
      autoPredatory ? 1 : 0,
      parsed.data.predatory_reason ||
        (autoPredatory
          ? "Missing ISSN and verified indexing with rapid-acceptance language."
          : null),
      parsed.data.verification_source || "User Entry",
      now
    );

    const created = listJournals().find((j) => j.id === id);
    return NextResponse.json({ journal: created }, { status: 201 });
  } catch (error) {
    console.error("Create journal error:", error);
    return NextResponse.json({ error: "Failed to add journal" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
