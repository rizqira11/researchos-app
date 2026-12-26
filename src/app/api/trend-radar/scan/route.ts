import { NextResponse } from "next/server";
import { z } from "zod";
import { ownerRoute } from "@/lib/auth/owner-route";
import { listManuscripts, listProjects } from "@/lib/db/queries";
import {
  DEFAULT_TREND_WEIGHTS,
  isTrendDomainId,
  type TrendDomainId,
} from "@/lib/trend-radar/domains";
import { type PortfolioItemLite } from "@/lib/trend-radar/scoring";
import { runTrendRadarScan } from "@/lib/trend-radar/sources";

const scanRequestSchema = z.object({
  domains: z.array(z.string()).max(8).optional(),
  windowDays: z.number().int().min(7).max(90).optional(),
  limit: z.number().int().min(1).max(10).optional(),
  weights: z
    .object({
      novelty: z.number().min(0).max(100),
      fieldRelevance: z.number().min(0).max(100),
      dataAvailability: z.number().min(0).max(100),
      experimentalFeasibility: z.number().min(0).max(100),
      publicationPotential: z.number().min(0).max(100),
      timeCost: z.number().min(0).max(100),
    })
    .refine(
      (w) =>
        w.novelty +
          w.fieldRelevance +
          w.dataAvailability +
          w.experimentalFeasibility +
          w.publicationPotential +
          w.timeCost ===
        100,
      "Total bobot skor harus sama dengan 100%"
    )
    .optional(),
});

async function handlePost(req: Request) {
  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = scanRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter pemindaian tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const domainIds: TrendDomainId[] | undefined = parsed.data.domains
      ?.filter(isTrendDomainId);

    // Load local portfolio ONLY to compute local similarity warnings.
    // Never sent to GitHub, Hacker News, OpenAlex, or arXiv.
    const portfolio: PortfolioItemLite[] = [
      ...listProjects().map((p) => ({
        id: p.id,
        type: "project" as const,
        title: p.title,
        keywords: p.keywords || [],
      })),
      ...listManuscripts().map((m) => ({
        id: m.id,
        type: "manuscript" as const,
        title: m.title,
        keywords: m.keywords || [],
      })),
    ];

    const result = await runTrendRadarScan({
      domainIds,
      windowDays: parsed.data.windowDays ?? 30,
      limit: parsed.data.limit ?? 10,
      weights: parsed.data.weights ?? DEFAULT_TREND_WEIGHTS,
      portfolio,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Trend radar scan error:", error);
    return NextResponse.json(
      { error: "Gagal memindai sumber tren publik saat ini." },
      { status: 502 }
    );
  }
}

export const POST = ownerRoute(handlePost);
