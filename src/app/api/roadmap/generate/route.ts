import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { listManuscripts, listProjects } from "@/lib/db/queries";

async function handlePost(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { year?: number; focus?: string };
  const year = body.year || 2027;
  const projects = listProjects();
  const manuscripts = listManuscripts();

  const suggestions = [];
  const p1 = projects.find((p) => p.status === "Manuscript Writing" || p.status === "Analysis") || projects[0];
  const p2 = projects.find((p) => p.status === "Experiment") || projects[1] || projects[0];
  const p3 = projects.find((p) => p.status === "Literature Review" || p.status === "Idea") || projects[2] || projects[0];

  suggestions.push({
    quarter: "Q1" as const,
    project_id: p1?.id || null,
    title: p1 ? `Finalize and submit manuscript for ${p1.project_code}` : "Complete literature synthesis and baseline study",
    description: manuscripts.some((m) => m.manuscript_status === "Revision")
      ? "Prioritize pending peer-review revision and verification checklist before new submissions."
      : "Complete statistical checks, figures, and target journal submission checklist.",
    expected_output: "Submitted or revised peer-reviewed manuscript",
    start_date: `${year}-01-05`,
    due_date: `${year}-03-25`,
    status: "Planned" as const,
  });

  suggestions.push({
    quarter: "Q2" as const,
    project_id: p2?.id || null,
    title: p2 ? `Complete controlled experiments for ${p2.project_code}` : "Execute experimental benchmark and dataset curation",
    description: "Log ablation parameters, reproducible metrics, and artifact links before drafting.",
    expected_output: "Validated experiment dataset and results table",
    start_date: `${year}-04-01`,
    due_date: `${year}-06-25`,
    status: "Planned" as const,
  });

  suggestions.push({
    quarter: "Q3" as const,
    project_id: p2?.id || null,
    title: body.focus ? `Draft primary paper on ${body.focus}` : "Draft experimental manuscript and register software/IP artifacts",
    description: "Pair manuscript drafting with software/copyright registration in My Works.",
    expected_output: "Submission-ready manuscript + IP filing draft",
    start_date: `${year}-07-01`,
    due_date: `${year}-09-25`,
    status: "Planned" as const,
  });

  suggestions.push({
    quarter: "Q4" as const,
    project_id: p3?.id || null,
    title: p3 ? `Advance ${p3.project_code} to pilot validation & annual review` : "Synthesize next-cycle research proposal and target Q1 journals",
    description: "Review annual citation/output progress and lock next year's research pillars.",
    expected_output: "Annual research portfolio review & Q4 manuscript draft",
    start_date: `${year}-10-01`,
    due_date: `${year}-12-15`,
    status: "Planned" as const,
  });

  return NextResponse.json({
    year,
    requiresConfirmation: true,
    suggestions,
    note: "Generated from your current projects and manuscripts. Review and confirm to save into your Roadmap.",
  });
}

export const POST = ownerRoute(handlePost);
