import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getMatchingWeights, listJournals } from "@/lib/db/queries";
import { matchJournals } from "@/lib/journal-matcher";
import type { MatchingWeights } from "@/lib/types";

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      title?: string;
      abstract?: string;
      keywords?: string[];
      methodology?: string;
      articleType?: string;
      desiredQuartile?: string;
      apcPreference?: "any" | "no-apc" | "under-2000" | "under-3500";
      weights?: MatchingWeights;
    };

    const journals = listJournals();
    const weights = body.weights || getMatchingWeights();

    const results = matchJournals(
      journals,
      {
        title: body.title || "",
        abstract: body.abstract || "",
        keywords: body.keywords || [],
        methodology: body.methodology || "",
        articleType: body.articleType || "Original Research",
        desiredQuartile: body.desiredQuartile,
        apcPreference: body.apcPreference,
      },
      weights
    );

    return NextResponse.json({ results, weights });
  } catch (error) {
    console.error("Journal match error:", error);
    return NextResponse.json(
      { error: "Failed to run journal matching" },
      { status: 500 }
    );
  }
}

export const POST = ownerRoute(handlePost);
