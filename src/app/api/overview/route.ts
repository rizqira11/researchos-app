import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { buildOverviewData } from "@/lib/db/queries";

async function handleGet() {
  try {
    const data = buildOverviewData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Overview error:", error);
    return NextResponse.json(
      { error: "Failed to load overview metrics" },
      { status: 500 }
    );
  }
}

export const GET = ownerRoute(handleGet);
