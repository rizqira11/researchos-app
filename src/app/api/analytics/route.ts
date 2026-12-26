import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import {
  buildOverviewData,
  listDatasets,
  listExperiments,
  listJournals,
  listManuscripts,
  listProjects,
  listSubmissions,
  listTasks,
  listWorks,
} from "@/lib/db/queries";

async function handleGet() {
  const overview = buildOverviewData();
  const projects = listProjects();
  const manuscripts = listManuscripts();
  const submissions = listSubmissions();
  const journals = listJournals();
  const works = listWorks();
  const tasks = listTasks();
  const datasets = listDatasets();
  const experiments = listExperiments();

  const domainMap = new Map<string, number>();
  for (const p of projects) {
    domainMap.set(p.domain, (domainMap.get(p.domain) || 0) + 1);
  }
  const domainDistribution = Array.from(domainMap.entries()).map(
    ([domain, count]) => ({ domain, count })
  );

  const quartileMap = new Map<string, number>();
  for (const m of manuscripts) {
    const q = m.journal_quartile || "Unassigned";
    quartileMap.set(q, (quartileMap.get(q) || 0) + 1);
  }
  const quartileDistribution = Array.from(quartileMap.entries()).map(
    ([quartile, count]) => ({ quartile, count })
  );

  return NextResponse.json({
    overview,
    domainDistribution,
    quartileDistribution,
    counts: {
      projects: projects.length,
      manuscripts: manuscripts.length,
      submissions: submissions.length,
      journals: journals.length,
      works: works.length,
      datasets: datasets.length,
      experiments: experiments.length,
      tasksDone: tasks.filter((t) => t.status === "Done").length,
      tasksOpen: tasks.filter((t) => t.status !== "Done").length,
    },
  });
}

export const GET = ownerRoute(handleGet);
