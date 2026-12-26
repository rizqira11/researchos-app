import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getProfile } from "@/lib/db/queries";

interface OpenAlexWork {
  id: string;
  title?: string;
  publication_year?: number;
  cited_by_count?: number;
  doi?: string | null;
  primary_location?: {
    source?: { display_name?: string };
    landing_page_url?: string;
  };
  authorships?: Array<{ author?: { display_name?: string } }>;
  topics?: Array<{ display_name?: string }>;
}

async function fetchArxivPreprints(query: string) {
  try {
    const res = await fetch(
      `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
        query
      )}&start=0&max_results=5&sortBy=submittedDate&sortOrder=descending`,
      { headers: { "User-Agent": "ResearchOS/1.0" }, next: { revalidate: 0 } }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = xml.split("<entry>").slice(1);
    return entries.map((chunk, idx) => {
      const getTag = (tag: string) => {
        const m = chunk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
        return m ? m[1].replace(/\s+/g, " ").trim() : "";
      };
      const id = getTag("id") || `arxiv-${idx}`;
      const title = getTag("title") || "Untitled arXiv preprint";
      const published = getTag("published");
      const year = published ? Number(published.slice(0, 4)) : null;
      const authorMatches = Array.from(
        chunk.matchAll(/<name>([\s\S]*?)<\/name>/gi)
      ).map((m) => m[1].trim());
      return {
        id,
        title,
        year,
        citations: 0,
        doi: null,
        venue: "arXiv Preprint",
        url: id,
        authors: authorMatches.slice(0, 4),
        topics: ["arXiv Preprint"],
      };
    });
  } catch {
    return [];
  }
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      query?: string;
      fromYear?: number;
      includeArxiv?: boolean;
    };

    const profile = getProfile();
    const query =
      (body.query || "").trim() ||
      profile.research_interests.slice(0, 2).join(" ") ||
      "TinyML wearable PPG";
    const fromYear =
      Math.trunc(Number(body.fromYear)) || new Date().getFullYear() - 2;

    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      query
    )}&filter=publication_year:>${fromYear - 1}&sort=cited_by_count:desc&per-page=10`;

    const [oaRes, arxivWorks] = await Promise.all([
      fetch(url, {
        headers: { "User-Agent": "ResearchOS/1.0 (Literature Radar)" },
        next: { revalidate: 0 },
      }),
      body.includeArxiv !== false ? fetchArxivPreprints(query) : Promise.resolve([]),
    ]);

    if (!oaRes.ok) {
      return NextResponse.json(
        { error: `OpenAlex Works API returned HTTP ${oaRes.status}` },
        { status: 502 }
      );
    }

    const json = (await oaRes.json()) as { results?: OpenAlexWork[] };
    const openAlexWorks = (json.results || []).map((w) => ({
      id: w.id,
      title: w.title || "Untitled work",
      year: w.publication_year ?? null,
      citations: w.cited_by_count ?? 0,
      doi: w.doi || null,
      venue: w.primary_location?.source?.display_name || "Venue unspecified",
      url: w.primary_location?.landing_page_url || w.doi || w.id,
      authors: (w.authorships || [])
        .slice(0, 4)
        .map((a) => a.author?.display_name)
        .filter(Boolean) as string[],
      topics: (w.topics || [])
        .slice(0, 3)
        .map((t) => t.display_name)
        .filter(Boolean) as string[],
    }));

    const works = [...openAlexWorks, ...arxivWorks];

    const topicCounts = new Map<string, number>();
    for (const w of works) {
      for (const t of w.topics) {
        topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
      }
    }
    const trendingTopics = Array.from(topicCounts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const digestSummary =
      works.length > 0
        ? `Retrieved ${openAlexWorks.length} OpenAlex publications and ${arxivWorks.length} recent arXiv preprints for "${query}" since ${fromYear}. Top recurring themes: ${
            trendingTopics
              .slice(0, 3)
              .map((t) => t.topic)
              .join(", ") || "None extracted"
          }. Verify full-text limitations before defining a new research gap.`
        : `No indexed publications returned for "${query}" since ${fromYear}. Broaden keywords or adjust start year.`;

    return NextResponse.json({
      query,
      fromYear,
      source: "OpenAlex Works API + arXiv API (Live)",
      fetchedAt: new Date().toISOString(),
      works,
      trendingTopics,
      digestSummary,
    });
  } catch (error) {
    console.error("Literature radar error:", error);
    return NextResponse.json(
      { error: "Unable to query OpenAlex / arXiv APIs right now." },
      { status: 502 }
    );
  }
}

export const POST = ownerRoute(handlePost);
