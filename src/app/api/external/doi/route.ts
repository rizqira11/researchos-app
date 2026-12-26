import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      doi?: string;
      source?: "crossref" | "datacite";
    };
    const rawDoi = (body.doi || "")
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
    if (!rawDoi || !rawDoi.includes("/")) {
      return NextResponse.json(
        { error: "Enter a valid DOI (for example: 10.1109/JIOT.2023.3268255)." },
        { status: 400 }
      );
    }

    if (body.source === "datacite") {
      const res = await fetch(
        `https://api.datacite.org/dois/${encodeURIComponent(rawDoi)}`,
        {
          headers: { Accept: "application/vnd.api+json" },
          next: { revalidate: 0 },
        }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `DataCite API returned HTTP ${res.status} for DOI ${rawDoi}` },
          { status: 502 }
        );
      }
      const json = (await res.json()) as {
        data?: {
          attributes?: {
            titles?: Array<{ title?: string }>;
            creators?: Array<{ name?: string }>;
            publisher?: string;
            publicationYear?: number;
            url?: string;
          };
        };
      };
      const attr = json.data?.attributes;
      return NextResponse.json({
        source: "DataCite API (Verified)",
        doi: rawDoi,
        title: attr?.titles?.[0]?.title || "Untitled dataset",
        authors: (attr?.creators || [])
          .map((c) => c.name)
          .filter(Boolean)
          .join(", "),
        venue: attr?.publisher || "DataCite Repository",
        year: attr?.publicationYear ?? null,
        url: attr?.url || `https://doi.org/${rawDoi}`,
        verified_at: new Date().toISOString(),
      });
    }

    const res = await fetch(
      `https://api.crossref.org/works/${encodeURIComponent(rawDoi)}`,
      {
        headers: { "User-Agent": "ResearchOS/1.0 (mailto:researchos@example.org)" },
        next: { revalidate: 0 },
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: `Crossref API returned HTTP ${res.status} for DOI ${rawDoi}` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      message?: {
        title?: string[];
        author?: Array<{ given?: string; family?: string }>;
        "container-title"?: string[];
        publisher?: string;
        issued?: { "date-parts"?: number[][] };
        URL?: string;
        ISSN?: string[];
      };
    };
    const msg = json.message;
    const authors = (msg?.author || [])
      .map((a) => `${a.given || ""} ${a.family || ""}`.trim())
      .filter(Boolean)
      .join(", ");

    return NextResponse.json({
      source: "Crossref REST API (Verified)",
      doi: rawDoi,
      title: msg?.title?.[0] || "Untitled publication",
      authors,
      venue: msg?.["container-title"]?.[0] || msg?.publisher || "",
      publisher: msg?.publisher || "",
      issn: msg?.ISSN?.[0] || null,
      year: msg?.issued?.["date-parts"]?.[0]?.[0] ?? null,
      url: msg?.URL || `https://doi.org/${rawDoi}`,
      verified_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("DOI lookup error:", error);
    return NextResponse.json(
      { error: "Unable to query Crossref / DataCite API right now." },
      { status: 502 }
    );
  }
}

export const POST = ownerRoute(handlePost);
