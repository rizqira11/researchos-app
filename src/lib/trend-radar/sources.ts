import {
  DEFAULT_TREND_WEIGHTS,
  TREND_DOMAINS,
  TREND_DOMAIN_MAP,
  type TrendDomainConfig,
  type TrendDomainId,
  type TrendWeights,
} from "./domains";
import {
  buildTrendOpportunity,
  tokenize,
  type AcademicCrossCheck,
  type AcademicPaperRef,
  type CommunitySignal,
  type PortfolioItemLite,
  type TrendOpportunity,
} from "./scoring";

type FetchFn = typeof fetch;

export interface SourceHealth {
  github: { status: "live" | "rate_limited" | "unavailable"; count: number; note?: string };
  hackerNews: { status: "live" | "unavailable"; count: number; note?: string };
  openAlex: { status: "live" | "unavailable"; count: number; note?: string };
  arxiv: { status: "live" | "unavailable"; count: number; note?: string };
}

export interface TrendRadarScanResult {
  fetchedAt: string;
  windowDays: number;
  selectedDomains: TrendDomainId[];
  weights: TrendWeights;
  scheduleActive: false;
  sources: SourceHealth;
  opportunities: TrendOpportunity[];
  totalCandidatesScanned: number;
  privacyNote: string;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function unixDaysAgo(days: number): number {
  return Math.floor((Date.now() - days * 86400 * 1000) / 1000);
}

function extractSearchTerms(title: string, domain: TrendDomainConfig): string {
  const tokens = tokenize(title).slice(0, 4);
  if (tokens.length >= 2) return tokens.join(" ");
  return domain.academicKeywords[0] || domain.label;
}

async function fetchGitHubForDomain(
  domain: TrendDomainConfig,
  windowDays: number,
  fetchImpl: FetchFn
): Promise<{ signals: CommunitySignal[]; status: "live" | "rate_limited" | "unavailable"; note?: string }> {
  const since = isoDateDaysAgo(Math.max(windowDays, 30));
  const q = `${domain.githubQuery} pushed:>=${since} stars:>=20`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=3`;
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "ResearchOS-TrendRadar/1.0",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 403 || res.status === 429) {
      return {
        signals: [],
        status: "rate_limited",
        note: "GitHub API publik mencapai batas laju sementara (tanpa token).",
      };
    }
    if (!res.ok) {
      return { signals: [], status: "unavailable", note: `GitHub HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      items?: Array<{
        id: number;
        full_name: string;
        name: string;
        description: string | null;
        html_url: string;
        stargazers_count: number;
        forks_count: number;
        created_at: string;
        topics?: string[];
        language?: string | null;
      }>;
    };
    const items = json.items || [];
    const signals: CommunitySignal[] = items.map((repo) => {
      const createdDate = (repo.created_at || "").slice(0, 10) || since;
      const desc = (repo.description || "").trim();
      const title = desc ? `${repo.name}: ${desc}` : repo.full_name;
      return {
        id: `gh-${domain.id}-${repo.id}`,
        source: "GitHub",
        domainId: domain.id,
        title: title.slice(0, 180),
        summary: desc || `Repositori publik ${repo.full_name}`,
        url: repo.html_url,
        publishedAt: createdDate,
        growthEvidence: `${repo.stargazers_count} bintang, ${repo.forks_count} fork (dibuat ${createdDate})`,
        popularityMetric: repo.stargazers_count || 0,
        secondaryMetric: repo.forks_count || 0,
        topics: [...(repo.topics || []).slice(0, 5), ...(repo.language ? [repo.language] : [])],
        queryTerms: extractSearchTerms(`${repo.name} ${desc}`, domain),
        isPublicCodeOrDataset: true,
      };
    });
    return { signals, status: "live" };
  } catch (err) {
    return {
      signals: [],
      status: "unavailable",
      note: err instanceof Error ? err.message : "GitHub request failed",
    };
  }
}

async function fetchHackerNewsForDomain(
  domain: TrendDomainConfig,
  windowDays: number,
  fetchImpl: FetchFn
): Promise<{ signals: CommunitySignal[]; status: "live" | "unavailable"; note?: string }> {
  const sinceUnix = unixDaysAgo(Math.max(windowDays, 180));
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    domain.hnQuery
  )}&tags=story&numericFilters=${encodeURIComponent(
    `points>=15,created_at_i>=${sinceUnix}`
  )}&hitsPerPage=3`;
  try {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": "ResearchOS-TrendRadar/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { signals: [], status: "unavailable", note: `HN Algolia HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      hits?: Array<{
        objectID: string;
        title?: string;
        url?: string | null;
        points?: number;
        num_comments?: number;
        created_at?: string;
      }>;
    };
    const hits = (json.hits || []).filter((h) => h.title && h.title.trim().length > 8);
    const signals: CommunitySignal[] = hits.map((hit) => {
      const date = (hit.created_at || "").slice(0, 10) || isoDateDaysAgo(0);
      const hnThread = `https://news.ycombinator.com/item?id=${hit.objectID}`;
      const title = (hit.title || "").trim();
      return {
        id: `hn-${domain.id}-${hit.objectID}`,
        source: "Hacker News",
        domainId: domain.id,
        title: title.slice(0, 180),
        summary: `Diskusi komunitas Hacker News mengenai ${title}`,
        url: hit.url || hnThread,
        discussionUrl: hnThread,
        publishedAt: date,
        growthEvidence: `${hit.points ?? 0} poin, ${hit.num_comments ?? 0} komentar (${date})`,
        popularityMetric: hit.points ?? 0,
        secondaryMetric: hit.num_comments ?? 0,
        topics: [domain.shortLabel, "Hacker News"],
        queryTerms: extractSearchTerms(title, domain),
        isPublicCodeOrDataset: /github\.com|huggingface\.co|open.?source|dataset|benchmark/i.test(
          `${title} ${hit.url || ""}`
        ),
      };
    });
    return { signals, status: "live" };
  } catch (err) {
    return {
      signals: [],
      status: "unavailable",
      note: err instanceof Error ? err.message : "HN request failed",
    };
  }
}

async function crossCheckAcademic(
  queryTerms: string,
  fetchImpl: FetchFn
): Promise<AcademicCrossCheck> {
  const fromYear = new Date().getFullYear() - 1;
  const oaUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
    queryTerms
  )}&filter=publication_year:>${fromYear - 1}&sort=publication_date:desc&per-page=3`;
  const arxivUrl = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
    queryTerms
  )}&start=0&max_results=3&sortBy=submittedDate&sortOrder=descending`;

  const [oaResult, arxivResult] = await Promise.all([
    (async () => {
      try {
        const res = await fetchImpl(oaUrl, {
          headers: { "User-Agent": "ResearchOS-TrendRadar/1.0" },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) return { ok: false as const, count: 0, papers: [] as AcademicPaperRef[] };
        const json = (await res.json()) as {
          meta?: { count?: number };
          results?: Array<{
            id: string;
            title?: string;
            publication_date?: string;
            publication_year?: number;
            cited_by_count?: number;
            doi?: string | null;
            primary_location?: {
              source?: { display_name?: string };
              landing_page_url?: string;
            };
          }>;
        };
        const papers: AcademicPaperRef[] = (json.results || []).map((w) => ({
          source: "OpenAlex",
          title: w.title || "Untitled OpenAlex work",
          url: w.primary_location?.landing_page_url || w.doi || w.id,
          publishedAt: w.publication_date || String(w.publication_year || fromYear),
          venue: w.primary_location?.source?.display_name || "OpenAlex",
          citations: w.cited_by_count ?? 0,
        }));
        return { ok: true as const, count: json.meta?.count ?? papers.length, papers };
      } catch {
        return { ok: false as const, count: 0, papers: [] as AcademicPaperRef[] };
      }
    })(),
    (async () => {
      try {
        const res = await fetchImpl(arxivUrl, {
          headers: { "User-Agent": "ResearchOS-TrendRadar/1.0" },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) return { ok: false as const, count: 0, papers: [] as AcademicPaperRef[] };
        const xml = await res.text();
        const totalMatch = xml.match(/<opensearch:totalResults[^>]*>(\d+)<\/opensearch:totalResults>/i);
        const entries = xml.split("<entry>").slice(1);
        const papers: AcademicPaperRef[] = entries.map((chunk) => {
          const getTag = (tag: string) => {
            const m = chunk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
            return m ? m[1].replace(/\s+/g, " ").trim() : "";
          };
          const id = getTag("id");
          const title = getTag("title") || "Untitled arXiv preprint";
          const published = getTag("published").slice(0, 10);
          return {
            source: "arXiv",
            title,
            url: id,
            publishedAt: published || String(fromYear),
            venue: "arXiv",
            citations: 0,
          };
        });
        const total = totalMatch ? Number(totalMatch[1]) : papers.length;
        return { ok: true as const, count: total, papers };
      } catch {
        return { ok: false as const, count: 0, papers: [] as AcademicPaperRef[] };
      }
    })(),
  ]);

  return {
    queryUsed: queryTerms,
    openAlexCount: oaResult.count,
    arxivCount: arxivResult.count,
    recentPapers: [...oaResult.papers.slice(0, 2), ...arxivResult.papers.slice(0, 2)],
    sourceStatus: {
      openAlex: oaResult.ok ? "live" : "unavailable",
      arxiv: arxivResult.ok ? "live" : "unavailable",
    },
  };
}

export async function runTrendRadarScan(options: {
  domainIds?: TrendDomainId[];
  windowDays?: number;
  limit?: number;
  weights?: TrendWeights;
  portfolio: PortfolioItemLite[];
  fetchImpl?: FetchFn;
}): Promise<TrendRadarScanResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const windowDays = Math.min(90, Math.max(7, options.windowDays ?? 30));
  const limit = Math.min(10, Math.max(1, options.limit ?? 10));
  const weights = options.weights ?? DEFAULT_TREND_WEIGHTS;

  const selectedDomains: TrendDomainId[] =
    options.domainIds && options.domainIds.length > 0
      ? options.domainIds
      : TREND_DOMAINS.map((d) => d.id);

  // Query GitHub and Hacker News using ONLY public domain queries (never private portfolio text).
  // To stay friendly to unauthenticated GitHub rate limits (10 req/min), cap GitHub calls per scan to at most 4 domains
  // when scanning all 8 domains, while HN Algolia covers all selected domains.
  const domainsToQuery = selectedDomains.map((id) => TREND_DOMAIN_MAP[id]);
  const githubDomains = domainsToQuery.slice(0, 4);

  const [ghResults, hnResults] = await Promise.all([
    Promise.all(githubDomains.map((d) => fetchGitHubForDomain(d, windowDays, fetchImpl))),
    Promise.all(domainsToQuery.map((d) => fetchHackerNewsForDomain(d, windowDays, fetchImpl))),
  ]);

  const rawSignals: CommunitySignal[] = [];
  let ghLive = false;
  let ghRateLimited = false;
  let ghCount = 0;
  let ghNote: string | undefined;
  for (const r of ghResults) {
    if (r.status === "live") ghLive = true;
    if (r.status === "rate_limited") {
      ghRateLimited = true;
      ghNote = r.note;
    }
    if (!ghNote && r.note) ghNote = r.note;
    ghCount += r.signals.length;
    rawSignals.push(...r.signals);
  }

  let hnLive = false;
  let hnCount = 0;
  let hnNote: string | undefined;
  for (const r of hnResults) {
    if (r.status === "live") hnLive = true;
    if (!hnNote && r.note) hnNote = r.note;
    hnCount += r.signals.length;
    rawSignals.push(...r.signals);
  }

  // Deduplicate by URL and select top balanced candidates across domains (up to limit)
  const seenUrls = new Set<string>();
  const uniqueSignals: CommunitySignal[] = [];
  for (const sig of rawSignals.sort((a, b) => b.popularityMetric - a.popularityMetric)) {
    const key = sig.url.toLowerCase();
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    uniqueSignals.push(sig);
  }

  // Round-robin pick across domains so no single domain dominates all 10 slots
  const byDomain = new Map<TrendDomainId, CommunitySignal[]>();
  for (const sig of uniqueSignals) {
    const arr = byDomain.get(sig.domainId) || [];
    arr.push(sig);
    byDomain.set(sig.domainId, arr);
  }
  const picked: CommunitySignal[] = [];
  let round = 0;
  while (picked.length < limit && round < 5) {
    let added = false;
    for (const dId of selectedDomains) {
      const arr = byDomain.get(dId);
      if (arr && arr[round]) {
        picked.push(arr[round]);
        added = true;
        if (picked.length >= limit) break;
      }
    }
    if (!added) break;
    round += 1;
  }

  // Cross-check each picked candidate against OpenAlex and arXiv
  const academicChecks = await Promise.all(
    picked.map((sig) => crossCheckAcademic(sig.queryTerms, fetchImpl))
  );

  let oaLive = false;
  let oaPapers = 0;
  let arxivLive = false;
  let arxivPapers = 0;

  const opportunities = picked.map((sig, idx) => {
    const ac = academicChecks[idx];
    if (ac.sourceStatus.openAlex === "live") oaLive = true;
    if (ac.sourceStatus.arxiv === "live") arxivLive = true;
    oaPapers += ac.recentPapers.filter((p) => p.source === "OpenAlex").length;
    arxivPapers += ac.recentPapers.filter((p) => p.source === "arXiv").length;
    return buildTrendOpportunity(sig, ac, options.portfolio, weights);
  });

  opportunities.sort((a, b) => b.totalScore - a.totalScore);

  return {
    fetchedAt: new Date().toISOString(),
    windowDays,
    selectedDomains,
    weights,
    scheduleActive: false,
    sources: {
      github: {
        status: ghLive ? "live" : ghRateLimited ? "rate_limited" : "unavailable",
        count: ghCount,
        note:
          ghDomainsNote(selectedDomains.length, githubDomains.length, ghNote),
      },
      hackerNews: {
        status: hnLive ? "live" : "unavailable",
        count: hnCount,
        note: hnNote,
      },
      openAlex: {
        status: oaLive ? "live" : "unavailable",
        count: oaPapers,
      },
      arxiv: {
        status: arxivLive ? "live" : "unavailable",
        count: arxivPapers,
      },
    },
    opportunities,
    totalCandidatesScanned: uniqueSignals.length,
    privacyNote:
      "Kueri ke GitHub, Hacker News, OpenAlex, dan arXiv hanya memakai kata kunci bidang publik. Peringatan kemiripan dihitung 100% secara lokal tanpa mengirim naskah atau proyek Anda ke layanan eksternal.",
  };
}

function ghDomainsNote(selectedCount: number, queriedCount: number, note?: string): string | undefined {
  if (note) return note;
  if (selectedCount > queriedCount) {
    return `Memindai ${queriedCount} bidang di GitHub per permintaan agar aman dari batas laju publik; filter 1–4 bidang untuk cakupan GitHub penuh.`;
  }
  return undefined;
}
