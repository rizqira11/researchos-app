import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { isBlobPersistenceEnabled } from "@/lib/db/blob-sync";
import {
  clearDemoWorkspace,
  reloadDemoWorkspace,
} from "@/lib/db/sqlite";
import {
  getMatchingWeights,
  isDemoActive,
  listDatasets,
  listExperiments,
  listJournals,
  listManuscripts,
  listProjects,
  listSubmissions,
  listWorks,
  setSetting,
} from "@/lib/db/queries";
import { matchingWeightsSchema } from "@/lib/validators";

async function handleGet(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("export") === "json") {
    return NextResponse.json({
      exported_at: new Date().toISOString(),
      projects: listProjects(),
      manuscripts: listManuscripts(),
      submissions: listSubmissions(),
      journals: listJournals(),
      datasets: listDatasets(),
      experiments: listExperiments(),
      works: listWorks(),
    });
  }

  return NextResponse.json({
    demoActive: isDemoActive(),
    matchingWeights: getMatchingWeights(),
    blobConfigured: isBlobPersistenceEnabled(),
    aiGatewayConfigured: Boolean(process.env.AI_GATEWAY_API_KEY?.trim()),
    openAiConfigured: Boolean(
      process.env.OPENAI_API_KEY?.trim() || process.env.AI_GATEWAY_API_KEY?.trim()
    ),
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
  });
}

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "clear_demo" | "reload_demo" | "save_weights";
      weights?: unknown;
    };

    if (body.action === "clear_demo") {
      clearDemoWorkspace();
      return NextResponse.json({ demoActive: false });
    }

    if (body.action === "reload_demo") {
      reloadDemoWorkspace();
      return NextResponse.json({ demoActive: true });
    }

    if (body.action === "save_weights") {
      const parsed = matchingWeightsSchema.safeParse(body.weights);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid matching weights" },
          { status: 400 }
        );
      }
      setSetting("matching_weights", parsed.data);
      return NextResponse.json({ matchingWeights: parsed.data });
    }

    return NextResponse.json({ error: "Unknown settings action" }, { status: 400 });
  } catch (error) {
    console.error("Settings POST error:", error);
    return NextResponse.json({ error: "Settings update failed" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
export const POST = ownerRoute(handlePost);
