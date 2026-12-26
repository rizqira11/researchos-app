import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import {
  listDatasets,
  listExperiments,
  listJournals,
  listManuscripts,
  listProjects,
  listWorks,
} from "@/lib/db/queries";

export interface GraphNode {
  id: string;
  label: string;
  kind: "Project" | "Dataset" | "Experiment" | "Manuscript" | "Journal" | "Innovation";
  meta: string;
  href: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  relation: string;
}

async function handleGet() {
  const projects = listProjects();
  const datasets = listDatasets();
  const experiments = listExperiments();
  const manuscripts = listManuscripts();
  const journals = listJournals();
  const works = listWorks();

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeIds = new Set<string>();

  const addNode = (node: GraphNode) => {
    if (!nodeIds.has(node.id)) {
      nodeIds.add(node.id);
      nodes.push(node);
    }
  };

  for (const p of projects) {
    addNode({
      id: `proj:${p.id}`,
      label: p.project_code,
      kind: "Project",
      meta: `${p.title} (${p.status})`,
      href: `/research/${p.id}`,
    });
  }

  for (const d of datasets) {
    addNode({
      id: `ds:${d.id}`,
      label: d.dataset_name.slice(0, 26),
      kind: "Dataset",
      meta: `${d.dataset_name} (${d.format})`,
      href: "/research/datasets",
    });
    if (d.project_id && nodeIds.has(`proj:${d.project_id}`)) {
      edges.push({ from: `ds:${d.id}`, to: `proj:${d.project_id}`, relation: "used in" });
    }
  }

  for (const e of experiments) {
    addNode({
      id: `exp:${e.id}`,
      label: e.experiment_code,
      kind: "Experiment",
      meta: `${e.experiment_name} (${e.model_name || "Model"})`,
      href: "/research/experiments",
    });
    if (e.project_id && nodeIds.has(`proj:${e.project_id}`)) {
      edges.push({ from: `proj:${e.project_id}`, to: `exp:${e.id}`, relation: "runs" });
    }
    if (e.dataset_id && nodeIds.has(`ds:${e.dataset_id}`)) {
      edges.push({ from: `ds:${e.dataset_id}`, to: `exp:${e.id}`, relation: "evaluates" });
    }
  }

  for (const j of journals) {
    addNode({
      id: `j:${j.id}`,
      label: j.journal_name.slice(0, 24),
      kind: "Journal",
      meta: `${j.journal_name} (${j.quartile}, ${j.publisher})`,
      href: "/journals",
    });
  }

  for (const m of manuscripts) {
    addNode({
      id: `ms:${m.id}`,
      label: m.title.slice(0, 26),
      kind: "Manuscript",
      meta: `${m.title} (${m.manuscript_status})`,
      href: `/publications/${m.id}`,
    });
    if (m.project_id && nodeIds.has(`proj:${m.project_id}`)) {
      edges.push({ from: `proj:${m.project_id}`, to: `ms:${m.id}`, relation: "produces" });
    }
    if (m.target_journal_id && nodeIds.has(`j:${m.target_journal_id}`)) {
      edges.push({ from: `ms:${m.id}`, to: `j:${m.target_journal_id}`, relation: "targets" });
    }
  }

  for (const w of works) {
    addNode({
      id: `ip:${w.id}`,
      label: w.title.slice(0, 24),
      kind: "Innovation",
      meta: `${w.title} (${w.category})`,
      href: "/works",
    });
    if (w.project_id && nodeIds.has(`proj:${w.project_id}`)) {
      edges.push({ from: `proj:${w.project_id}`, to: `ip:${w.id}`, relation: "creates IP" });
    }
  }

  return NextResponse.json({ nodes, edges });
}

export const GET = ownerRoute(handleGet);
