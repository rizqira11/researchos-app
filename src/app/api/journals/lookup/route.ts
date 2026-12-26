import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";

interface MappedJournalCandidate {
  external_id: string;
  source_badge: "Scopus API" | "OpenAlex" | "OpenAlex (ID)" | "DOAJ";
  journal_name: string;
  publisher: string;
  issn: string | null;
  eissn: string | null;
  website: string | null;
  scope: string;
  indexing_sources: string[];
  access_model: "Open Access" | "Hybrid" | "Subscription";
  apc: number | null;
  apc_currency: string;
  citation_metric: string | null;
  verification_status: "Verified" | "Partially Verified";
  verification_source: string;
  last_verified_at: string;
}

async function queryScopusSerials(
  q: string,
  now: string
): Promise<MappedJournalCandidate[]> {
  const apiKey = process.env.SCOPUS_API_KEY?.trim();
  if (!apiKey) return [];
  try {
    const res = await fetch(
      `https://api.elsevier.com/content/serial/title?title=${encodeURIComponent(
        q
      )}&count=8`,
      {
        headers: {
          "X-ELS-APIKey": apiKey,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 0 },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      "serial-metadata-response"?: {
        entry?: Array<{
          "dc:title"?: string;
          "dc:publisher"?: string;
          "prism:issn"?: string;
          "prism:eIssn"?: string;
          openaccess?: string;
          "source-id"?: string;
          link?: Array<{ "@href"?: string; "@ref"?: string }>;
          "subject-area"?: Array<{ "$": string }>;
          citeScoreYearInfoList?: {
            citeScoreCurrentMetric?: string;
            citeScoreCurrentMetricYear?: string;
          };
          SJRList?: { SJR?: Array<{ "$": string; "@year"?: string }> };
          SNIPList?: { SNIP?: Array<{ "$": string; "@year"?: string }> };
        }>;
      };
    };

    const entries = data["serial-metadata-response"]?.entry || [];
    return entries
      .filter((e) => e["dc:title"])
      .map((e) => {
        const subjects = (e["subject-area"] || [])
          .slice(0, 5)
          .map((s) => s.$)
          .filter(Boolean);
        const cs = e.citeScoreYearInfoList?.citeScoreCurrentMetric;
        const csYear = e.citeScoreYearInfoList?.citeScoreCurrentMetricYear;
        const sjr = e.SJRList?.SJR?.[0]?.$;
        const snip = e.SNIPList?.SNIP?.[0]?.$;
        const metricParts = [
          cs ? `CiteScore ${cs}${csYear ? ` (${csYear})` : ""}` : null,
          sjr ? `SJR ${sjr}` : null,
          snip ? `SNIP ${snip}` : null,
        ].filter(Boolean);

        const homepage =
          e.link?.find((l) => l["@ref"] === "homepage")?.["@href"] ||
          e.link?.find((l) => l["@ref"] === "scopus-source")?.["@href"] ||
          null;

        return {
          external_id: `scopus:${e["source-id"] || e["prism:issn"] || e["dc:title"]}`,
          source_badge: "Scopus API" as const,
          journal_name: String(e["dc:title"]),
          publisher: e["dc:publisher"] || "Publisher not listed",
          issn: e["prism:issn"] || null,
          eissn: e["prism:eIssn"] || null,
          website: homepage,
          scope:
            subjects.length > 0
              ? `Scopus Subject Areas: ${subjects.join(", ")}.`
              : "Indexed in Scopus Serial Title registry.",
          indexing_sources: ["Scopus"],
          access_model: e.openaccess === "1" ? "Open Access" : "Hybrid",
          apc: null,
          apc_currency: "USD",
          citation_metric:
            metricParts.length > 0 ? metricParts.join(" · ") : "Indexed in Scopus",
          verification_status: "Verified" as const,
          verification_source: "Elsevier Scopus Serial Title API",
          last_verified_at: now,
        };
      });
  } catch {
    return [];
  }
}

async function queryOpenAlexSources(
  q: string,
  now: string,
  indonesiaOnly: boolean
): Promise<MappedJournalCandidate[]> {
  try {
    const filterParam = indonesiaOnly ? "&filter=country_code:ID" : "";
    const url = `https://api.openalex.org/sources?search=${encodeURIComponent(
      q
    )}${filterParam}&per-page=8`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ResearchOS/1.0 (Journal Finder)" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 0 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id: string;
        display_name: string;
        issn_l?: string | null;
        issn?: string[] | null;
        host_organization_name?: string | null;
        homepage_url?: string | null;
        is_oa?: boolean;
        is_in_doaj?: boolean;
        apc_usd?: number | null;
        works_count?: number;
        summary_stats?: { "2yr_mean_citedness"?: number };
        topics?: Array<{ display_name: string }>;
      }>;
    };

    return (data.results || []).map((src) => {
      const indexing: string[] = ["OpenAlex"];
      if (src.is_in_doaj) indexing.push("DOAJ");
      const mean2yr = src.summary_stats?.["2yr_mean_citedness"];
      const topics = (src.topics || []).slice(0, 5).map((t) => t.display_name);

      return {
        external_id: src.id,
        source_badge: indonesiaOnly ? ("OpenAlex (ID)" as const) : ("OpenAlex" as const),
        journal_name: src.display_name,
        publisher: src.host_organization_name || "Publisher not listed",
        issn: src.issn_l || src.issn?.[0] || null,
        eissn: src.issn?.[1] || src.issn_l || null,
        website: src.homepage_url || null,
        scope:
          topics.length > 0
            ? `Primary topics: ${topics.join(", ")}.`
            : indonesiaOnly
            ? "Indonesian academic journal indexed in OpenAlex (verify SINTA rank on sinta.kemdikbud.go.id)."
            : "Verify detailed aims and scope on publisher homepage.",
        indexing_sources: indexing,
        access_model: src.is_oa ? "Open Access" : "Hybrid",
        apc: typeof src.apc_usd === "number" ? src.apc_usd : null,
        apc_currency: "USD",
        citation_metric:
          typeof mean2yr === "number"
            ? `OpenAlex 2yr mean citedness: ${mean2yr.toFixed(2)} (${src.works_count ?? 0} works)`
            : null,
        verification_status:
          src.issn_l || src.is_in_doaj ? "Verified" : "Partially Verified",
        verification_source: `OpenAlex Sources API (${src.id})`,
        last_verified_at: now,
      };
    });
  } catch {
    return [];
  }
}

async function queryDoajJournals(
  q: string,
  now: string
): Promise<MappedJournalCandidate[]> {
  try {
    const res = await fetch(
      `https://doaj.org/api/search/journals/${encodeURIComponent(q)}?pageSize=6`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 0 },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id: string;
        bibjson?: {
          title?: string;
          publisher?: { name?: string };
          pissn?: string;
          eissn?: string;
          ref?: { journal?: string };
          apc?: { has_apc?: boolean; max?: Array<{ price?: number; currency?: string }> };
          subject?: Array<{ term?: string }>;
        };
      }>;
    };

    return (data.results || [])
      .filter((r) => r.bibjson?.title)
      .map((r) => {
        const b = r.bibjson!;
        const apcInfo = b.apc?.max?.[0];
        const subjects = (b.subject || [])
          .slice(0, 4)
          .map((s) => s.term)
          .filter(Boolean);
        return {
          external_id: `doaj:${r.id}`,
          source_badge: "DOAJ" as const,
          journal_name: String(b.title),
          publisher: b.publisher?.name || "Publisher not listed",
          issn: b.pissn || b.eissn || null,
          eissn: b.eissn || null,
          website: b.ref?.journal || null,
          scope:
            subjects.length > 0
              ? `DOAJ Subjects: ${subjects.join(", ")}.`
              : "DOAJ-indexed peer-reviewed Open Access journal.",
          indexing_sources: ["DOAJ"],
          access_model: "Open Access" as const,
          apc: b.apc?.has_apc === false ? 0 : apcInfo?.price ?? null,
          apc_currency: apcInfo?.currency || "USD",
          citation_metric:
            b.apc?.has_apc === false ? "No APC (Diamond OA in DOAJ)" : "DOAJ Verified OA",
          verification_status: "Verified" as const,
          verification_source: `DOAJ Public API (${r.id})`,
          last_verified_at: now,
        };
      });
  } catch {
    return [];
  }
}

async function handlePost(req: Request) {
  try {
    const { query, source = "all" } = (await req.json()) as {
      query?: string;
      source?: "all" | "scopus" | "openalex" | "indonesia" | "doaj";
    };
    const q = (query || "").trim();
    if (q.length < 2) {
      return NextResponse.json(
        { error: "Enter at least 2 characters (journal title, topic, or ISSN)." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    let results: MappedJournalCandidate[] = [];

    if (source === "scopus") {
      results = await queryScopusSerials(q, now);
    } else if (source === "openalex") {
      results = await queryOpenAlexSources(q, now, false);
    } else if (source === "indonesia") {
      results = await queryOpenAlexSources(q, now, true);
    } else if (source === "doaj") {
      results = await queryDoajJournals(q, now);
    } else {
      const [scopus, oa, doaj] = await Promise.all([
        queryScopusSerials(q, now),
        queryOpenAlexSources(q, now, false),
        queryDoajJournals(q, now),
      ]);
      const seen = new Set<string>();
      for (const item of [...scopus, ...oa, ...doaj]) {
        const key = (item.issn || item.journal_name).toLowerCase().trim();
        if (!seen.has(key)) {
          seen.add(key);
          results.push(item);
        }
      }
    }

    const db = getDb();
    db.prepare(
      `INSERT INTO external_sync_logs (id, source, sync_type, sync_status, records_processed, error_message, synced_at)
       VALUES (?, ?, 'Journal Lookup', 'Success', ?, NULL, ?)`
    ).run(crypto.randomUUID(), `Journal Lookup (${source})`, results.length, now);

    return NextResponse.json({
      results,
      scopusEnabled: Boolean(process.env.SCOPUS_API_KEY?.trim()),
      queried_at: now,
    });
  } catch (error) {
    console.error("Journal lookup error:", error);
    return NextResponse.json(
      { error: "Unable to query journal registries right now." },
      { status: 502 }
    );
  }
}

export const POST = ownerRoute(handlePost);
