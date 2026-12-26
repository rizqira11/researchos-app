import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb, logAudit } from "@/lib/db/sqlite";

interface ScannedGrant {
  title: string;
  funder: string;
  scheme: string;
  deadline: string | null;
  currency: string;
  eligibility_notes: string;
  proposal_summary: string;
  scope: "National" | "International";
}

function parseUsDateToIso(raw?: string | null): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1]}-${m[2]}`;
}

async function scanGrantsGov(targetYear: number): Promise<ScannedGrant[]> {
  const queries = [
    "artificial intelligence cybersecurity",
    "wearable digital health sensor",
  ];
  const results: ScannedGrant[] = [];
  const seen = new Set<string>();

  for (const keyword of queries) {
    try {
      const res = await fetch("https://api.grants.gov/v1/api/search2", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ResearchOS/1.0 (Grant Radar)",
        },
        body: JSON.stringify({
          rows: 10,
          keyword,
          oppStatuses: "posted|forecasted",
        }),
        next: { revalidate: 0 },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: {
          oppHits?: Array<{
            id?: string;
            number?: string;
            title?: string;
            agency?: string;
            closeDate?: string;
            oppStatus?: string;
          }>;
        };
      };
      for (const hit of json.data?.oppHits || []) {
        const title = (hit.title || "").trim();
        if (!title) continue;
        const isoDeadline = parseUsDateToIso(hit.closeDate);
        const yearStr = String(targetYear);
        const matchesYear =
          (isoDeadline && isoDeadline.startsWith(yearStr)) ||
          title.includes(yearStr);
        if (!matchesYear) continue;
        const key = `${title.toLowerCase()}::${(hit.agency || "").toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const url = hit.id
          ? `https://www.grants.gov/search-results-detail/${encodeURIComponent(hit.id)}`
          : "https://www.grants.gov/";
        results.push({
          title,
          funder: (hit.agency || "Grants.gov").trim(),
          scheme: hit.number ? `International · ${hit.number}` : "International · Grants.gov",
          deadline: isoDeadline,
          currency: "USD",
          eligibility_notes: `Status: ${hit.oppStatus || "posted"}. Cek syarat kolaborasi internasional / sub-award.`,
          proposal_summary: `Sumber: ${url}`,
          scope: "International",
        });
      }
    } catch {
      // Ignore transient upstream errors so other sources still succeed
    }
  }
  return results;
}

async function scanIndonesianGrantsSerpApi(targetYear: number): Promise<ScannedGrant[]> {
  const serpKey = process.env.SERPAPI_API_KEY?.trim();
  if (!serpKey) return [];
  const results: ScannedGrant[] = [];
  const seen = new Set<string>();
  const q = `(BIMA OR DRTPM OR "RIIM" OR "RISPRO" OR "hibah penelitian") ${targetYear} (site:go.id OR site:brin.go.id OR site:kemenkeu.go.id)`;

  try {
    const res = await fetch(
      `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(q)}&hl=id&gl=id&num=8&api_key=${encodeURIComponent(serpKey)}`,
      { next: { revalidate: 0 } }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      organic_results?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        source?: string;
      }>;
    };
    for (const item of data.organic_results || []) {
      const title = (item.title || "").trim();
      const link = (item.link || "").trim();
      const snippet = (item.snippet || "").trim();
      if (!title || !link) continue;
      const text = `${title} ${snippet}`;
      if (!text.includes(String(targetYear))) continue;
      const funder = link.includes("brin.go.id")
        ? "BRIN"
        : link.includes("kemenkeu.go.id")
          ? "LPDP Kemenkeu"
          : link.includes("kemdiktisaintek") || link.includes("kemdikbud")
            ? "Kemdiktisaintek (BIMA)"
            : item.source || "Hibah Nasional RI";
      const key = `${title.toLowerCase()}::${funder.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        title,
        funder,
        scheme: `National · ${targetYear}`,
        deadline: null,
        currency: "IDR",
        eligibility_notes: snippet.slice(0, 280) || "Periksa panduan resmi pendanaan 2027.",
        proposal_summary: `Sumber: ${link}`,
        scope: "National",
      });
    }
  } catch {
    // Non-fatal
  }
  return results;
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      year?: number;
      autoSave?: boolean;
      includeNationalWeb?: boolean;
    };
    const targetYear = Number(body.year) || 2027;
    const autoSave = body.autoSave !== false;
    const includeNationalWeb = body.includeNationalWeb !== false;

    const [intlGrants, natGrants] = await Promise.all([
      scanGrantsGov(targetYear),
      includeNationalWeb ? scanIndonesianGrantsSerpApi(targetYear) : Promise.resolve([]),
    ]);

    const found = [...natGrants, ...intlGrants];
    const db = getDb();
    const now = new Date().toISOString();
    let inserted = 0;
    let skipped = 0;

    if (autoSave) {
      const checkStmt = db.prepare(
        "SELECT id FROM grants WHERE LOWER(TRIM(title)) = LOWER(?) AND LOWER(TRIM(funder)) = LOWER(?) LIMIT 1"
      );
      const insertStmt = db.prepare(
        `INSERT INTO grants (
          id, project_id, title, funder, scheme, deadline, max_budget, planned_budget,
          currency, eligibility_notes, status, proposal_summary, is_demo, created_at
        ) VALUES (?, NULL, ?, ?, ?, ?, NULL, NULL, ?, ?, 'Radar', ?, 0, ?)`
      );

      for (const g of found) {
        const exists = checkStmt.get(g.title, g.funder) as { id: string } | undefined;
        if (exists) {
          skipped += 1;
          continue;
        }
        insertStmt.run(
          crypto.randomUUID(),
          g.title,
          g.funder,
          g.scheme,
          g.deadline,
          g.currency,
          g.eligibility_notes,
          g.proposal_summary,
          now
        );
        inserted += 1;
      }

      if (inserted > 0) {
        logAudit("Grant", "scan", "Sync", `Scanned ${targetYear} grants: +${inserted} new, ${skipped} existing`);
      }
    }

    return NextResponse.json({
      year: targetYear,
      scanned: found.length,
      inserted,
      skipped,
      sources: {
        grantsGov: intlGrants.length,
        nationalWeb: natGrants.length,
      },
      items: found,
      scannedAt: now,
    });
  } catch (error) {
    console.error("Grant scan error:", error);
    return NextResponse.json({ error: "Failed to scan grant sources" }, { status: 500 });
  }
}

export const POST = ownerRoute(handlePost);
