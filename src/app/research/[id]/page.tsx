"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DemoBadge,
  Field,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
  statusTone,
} from "@/components/ui/primitives";
import {
  PROJECT_STATUSES,
  type Experiment,
  type Manuscript,
  type ResearchDataset,
  type ResearchDocument,
  type ResearchProject,
  type ResearchTask,
} from "@/lib/types";
import { formatDate } from "@/lib/utils";

const TABS = [
  "Overview",
  "Research Gap",
  "Methodology",
  "Tasks",
  "Documents",
  "Dataset",
  "Experiments",
  "Manuscripts",
  "Timeline",
  "AI Insights",
] as const;

type TabName = (typeof TABS)[number];

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabName>("Overview");
  const [logNote, setLogNote] = useState("");
  const [logType, setLogType] = useState<"Note" | "Experiment" | "Decision">("Note");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [docName, setDocName] = useState("");
  const [docText, setDocText] = useState("");
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: projData, isLoading, isError, refetch } = useQuery<{
    project: ResearchProject;
  }>({
    queryKey: ["project", id],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    },
  });

  const { data: tasksData } = useQuery<{ tasks: ResearchTask[] }>({
    queryKey: ["tasks"],
    queryFn: () => fetch("/api/tasks").then((r) => r.json()),
  });
  const { data: docsData } = useQuery<{ documents: ResearchDocument[] }>({
    queryKey: ["documents"],
    queryFn: () => fetch("/api/documents").then((r) => r.json()),
  });
  const { data: datasetsData } = useQuery<{ datasets: ResearchDataset[] }>({
    queryKey: ["datasets"],
    queryFn: () => fetch("/api/datasets").then((r) => r.json()),
  });
  const { data: expsData } = useQuery<{ experiments: Experiment[] }>({
    queryKey: ["experiments"],
    queryFn: () => fetch("/api/experiments").then((r) => r.json()),
  });
  const { data: msData } = useQuery<{ manuscripts: Manuscript[] }>({
    queryKey: ["manuscripts"],
    queryFn: () => fetch("/api/manuscripts").then((r) => r.json()),
  });

  if (isLoading) {
    return (
      <StateBlock
        state="loading"
        title="Loading project dossier"
        description="Fetching research gap, logbook, linked datasets, and manuscripts."
      />
    );
  }

  if (isError || !projData?.project) {
    return (
      <StateBlock
        state="error"
        title="Project dossier unavailable"
        description="This research project could not be loaded or may have been archived."
        onRetry={() => refetch()}
      />
    );
  }

  const project = projData.project;
  const projectTasks = (tasksData?.tasks || []).filter((t) => t.project_id === id);
  const projectDocs = (docsData?.documents || []).filter((d) => d.project_id === id);
  const projectDatasets = (datasetsData?.datasets || []).filter((d) => d.project_id === id);
  const projectExps = (expsData?.experiments || []).filter((e) => e.project_id === id);
  const projectMs = (msData?.manuscripts || []).filter((m) => m.project_id === id);

  async function patchProject(payload: Record<string, unknown>) {
    setSaving(true);
    try {
      await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await queryClient.invalidateQueries({ queryKey: ["project", id] });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } finally {
      setSaving(false);
    }
  }

  async function addLogbook(e: React.FormEvent) {
    e.preventDefault();
    if (!logNote.trim()) return;
    await patchProject({
      add_logbook_note: { note: logNote.trim(), type: logType },
    });
    setLogNote("");
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: id,
        title: taskTitle.trim(),
        due_date: taskDue || null,
        priority: "Medium",
      }),
    });
    setTaskTitle("");
    setTaskDue("");
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
  }

  async function addDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!docName.trim()) return;
    await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: id,
        document_name: docName.trim(),
        document_type: "Research Document",
        extracted_text: docText.trim(),
      }),
    });
    setDocName("");
    setDocText("");
    queryClient.invalidateQueries({ queryKey: ["documents"] });
  }

  async function runProjectAi(mode: "gap_analyzer" | "strategist") {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          projectId: id,
          prompt:
            mode === "gap_analyzer"
              ? `Analyze research gaps, methodological risks, and open hypotheses for project ${project.title}.`
              : `Recommend the next concrete research and publication steps for project ${project.title}.`,
        }),
      });
      const json = await res.json();
      setAiResult(json.answer || json.error);
    } finally {
      setAiBusy(false);
    }
  }

  async function archiveProject() {
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: ["projects"] });
    router.push("/research");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-2 text-xs text-[var(--fg-muted)]">
          <Link href="/research" className="hover:underline">
            Research Projects
          </Link>
          <span>/</span>
          <span className="font-mono-code">{project.project_code}</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge label={project.status} tone={statusTone(project.status)} />
              <StatusBadge label={`Priority: ${project.priority}`} />
              {project.is_demo && <DemoBadge />}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
              {project.title}
            </h1>
            <p className="text-xs text-[var(--fg-muted)]">
              Domain: {project.domain} · Target venue: {project.target_journal || "Not selected"} · Target date: {formatDate(project.target_date)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="stage-select" className="sr-only">
              Change project stage
            </label>
            <select
              id="stage-select"
              value={project.status}
              disabled={saving}
              onChange={(e) => patchProject({ status: e.target.value })}
              className="min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)]"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <SecondaryButton type="button" onClick={archiveProject}>
              Archive project
            </SecondaryButton>
          </div>
        </div>
      </div>

      {/* 10-tab navigation matching PRD Section 12 */}
      <div role="tablist" aria-label="Project sections" className="flex gap-1.5 overflow-x-auto pb-1 border-b border-[var(--border-subtle)]">
        {TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab)}
              className={`min-h-[44px] sm:min-h-[36px] whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                  : "text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {activeTab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Panel className="lg:col-span-7 p-5 space-y-4">
            <h2 className="text-base font-semibold text-[var(--fg)]">Project Brief</h2>
            <div>
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Abstract</p>
              <p className="mt-1 text-sm text-[var(--fg)] whitespace-pre-line">
                {project.abstract || "No abstract recorded yet."}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Background & Problem</p>
              <p className="mt-1 text-sm text-[var(--fg)] whitespace-pre-line">
                {project.background || project.research_problem || "Not yet documented."}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Objectives & Research Questions</p>
              <p className="mt-1 text-sm text-[var(--fg)] whitespace-pre-line">
                {project.objectives || "Not specified."}
                {project.research_questions ? `\n\nQuestions: ${project.research_questions}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Keywords</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {project.keywords.length === 0 ? (
                  <span className="text-xs text-[var(--fg-muted)]">None listed</span>
                ) : (
                  project.keywords.map((k) => (
                    <span
                      key={k}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--fg)]"
                    >
                      {k}
                    </span>
                  ))
                )}
              </div>
            </div>
          </Panel>

          <Panel className="lg:col-span-5 p-5 space-y-4">
            <h2 className="text-base font-semibold text-[var(--fg)]">Research Logbook</h2>
            <form onSubmit={addLogbook} className="space-y-2.5">
              <div className="flex gap-2">
                <label htmlFor="log-type" className="sr-only">
                  Log entry type
                </label>
                <select
                  id="log-type"
                  value={logType}
                  onChange={(e) =>
                    setLogType(e.target.value as "Note" | "Experiment" | "Decision")
                  }
                  className="min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--fg)]"
                >
                  <option value="Note">Note</option>
                  <option value="Experiment">Experiment</option>
                  <option value="Decision">Decision</option>
                </select>
                <label htmlFor="log-note" className="sr-only">
                  Logbook note
                </label>
                <input
                  id="log-note"
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="Record observation or decision..."
                  className={inputClassName}
                />
              </div>
              <PrimaryButton type="submit" className="w-full">
                Add logbook entry
              </PrimaryButton>
            </form>

            {project.logbook_notes.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">
                No logbook notes recorded yet.
              </p>
            ) : (
              <ul className="space-y-2.5 max-h-80 overflow-y-auto">
                {project.logbook_notes.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[var(--fg-muted)]">
                      <span className="font-semibold text-[var(--fg)]">{entry.type}</span>
                      <span className="font-mono-code">{entry.date}</span>
                    </div>
                    <p className="mt-1 text-[var(--fg)]">{entry.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {activeTab === "Research Gap" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">Research Gap & Novelty</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-4">
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Identified Research Gap</p>
              <p className="mt-2 text-sm text-[var(--fg)]">
                {project.research_gap || "Not documented yet."}
              </p>
            </div>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-4">
              <p className="text-xs font-semibold text-[var(--fg-muted)]">Proposed Novelty</p>
              <p className="mt-2 text-sm text-[var(--fg)]">
                {project.novelty || "Not documented yet."}
              </p>
            </div>
          </div>
        </Panel>
      )}

      {activeTab === "Methodology" && (
        <Panel className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">Research Methodology</h2>
          <p className="text-sm text-[var(--fg)] whitespace-pre-line">
            {project.methodology || "No methodology description saved yet."}
          </p>
        </Panel>
      )}

      {activeTab === "Tasks" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">Project Tasks</h2>
          <form onSubmit={addTask} className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="proj-task-title" className="sr-only">
              New task title
            </label>
            <input
              id="proj-task-title"
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="New task for this project..."
              className={inputClassName}
            />
            <label htmlFor="proj-task-due" className="sr-only">
              Task due date
            </label>
            <input
              id="proj-task-due"
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)]"
            />
            <PrimaryButton type="submit">Add task</PrimaryButton>
          </form>

          {projectTasks.length === 0 ? (
            <StateBlock
              state="empty"
              title="No tasks linked to this project"
              description="Add concrete tasks above to track experiments, revisions, and literature milestones."
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {projectTasks.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[var(--fg)]">{t.title}</p>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Due: {formatDate(t.due_date)} · Priority: {t.priority}
                    </p>
                  </div>
                  <select
                    aria-label={`Status for ${t.title}`}
                    value={t.status}
                    onChange={async (e) => {
                      await fetch(`/api/tasks/${t.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      queryClient.invalidateQueries({ queryKey: ["tasks"] });
                    }}
                    className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)]"
                  >
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {activeTab === "Documents" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Project Documents & RAG Context
          </h2>
          <form onSubmit={addDocument} className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
            <Field id="doc-name" label="Document or paper title">
              <input
                id="doc-name"
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g. IEEE_PPG_Baseline_2025.pdf"
                className={inputClassName}
              />
            </Field>
            <Field id="doc-text" label="Extracted notes or abstract text (indexed for AI Research Lab)">
              <textarea
                id="doc-text"
                rows={3}
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                placeholder="Paste key findings, limitations, or methodology notes..."
                className={inputClassName}
              />
            </Field>
            <PrimaryButton type="submit">Attach document record</PrimaryButton>
          </form>

          {projectDocs.length === 0 ? (
            <StateBlock
              state="empty"
              title="No documents attached"
              description="Add paper notes or extracted text above so AI Gap Analysis can ground answers in your files."
            />
          ) : (
            <ul className="space-y-3">
              {projectDocs.map((d) => (
                <li
                  key={d.id}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--fg)]">
                      {d.document_name}
                    </span>
                    <span className="text-xs text-[var(--fg-muted)]">v{d.version}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">{d.extracted_text}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {activeTab === "Dataset" && (
        <Panel className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fg)]">Linked Datasets</h2>
            <Link href="/research/datasets" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
              Manage all datasets
            </Link>
          </div>
          {projectDatasets.length === 0 ? (
            <StateBlock
              state="empty"
              title="No datasets linked to this project"
              description="Register a dataset in the Datasets directory and link it to this project."
            />
          ) : (
            <ul className="space-y-2.5">
              {projectDatasets.map((ds) => (
                <li key={ds.id} className="rounded border border-[var(--border-subtle)] p-3 text-sm">
                  <p className="font-medium text-[var(--fg)]">{ds.dataset_name}</p>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">
                    Format: {ds.format} · Records: {ds.record_count ?? "Unspecified"} · Privacy: {ds.privacy_level}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {activeTab === "Experiments" && (
        <Panel className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fg)]">Linked Experiments</h2>
            <Link href="/research/experiments" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
              Manage all experiments
            </Link>
          </div>
          {projectExps.length === 0 ? (
            <StateBlock
              state="empty"
              title="No experiments recorded for this project"
              description="Log experiment configurations, training parameters, and quantitative results."
            />
          ) : (
            <ul className="space-y-2.5">
              {projectExps.map((exp) => (
                <li key={exp.id} className="rounded border border-[var(--border-subtle)] p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--fg)]">{exp.experiment_name}</span>
                    <span className="font-mono-code text-xs text-[var(--fg-muted)]">{exp.experiment_code}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">{exp.results}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {activeTab === "Manuscripts" && (
        <Panel className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fg)]">Linked Manuscripts</h2>
            <Link href="/publications" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
              All manuscripts
            </Link>
          </div>
          {projectMs.length === 0 ? (
            <StateBlock
              state="empty"
              title="No manuscripts linked yet"
              description="Create a manuscript under Publications and associate it with this project."
            />
          ) : (
            <ul className="space-y-2.5">
              {projectMs.map((m) => (
                <li key={m.id} className="rounded border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-2">
                  <div>
                    <Link href={`/publications/${m.id}`} className="text-sm font-medium text-[var(--fg)] hover:underline">
                      {m.title}
                    </Link>
                    <p className="text-xs text-[var(--fg-muted)]">{m.target_journal_name || "No target journal"}</p>
                  </div>
                  <StatusBadge label={m.manuscript_status} tone={statusTone(m.manuscript_status)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {activeTab === "Timeline" && (
        <Panel className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">Project Timeline</h2>
          <p className="text-sm text-[var(--fg-muted)]">
            Start date: {formatDate(project.start_date)} · Target completion: {formatDate(project.target_date)} · Last updated: {formatDate(project.updated_at)}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-9 gap-2 pt-2">
            {PROJECT_STATUSES.map((s) => {
              const isCurrent = s === project.status;
              return (
                <div
                  key={s}
                  className={`rounded border p-2 text-center text-[11px] font-medium ${
                    isCurrent
                      ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg)] text-[var(--fg-muted)]"
                  }`}
                >
                  {s}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {activeTab === "AI Insights" && (
        <Panel className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">AI Project Analysis</h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Grounded strictly in this project&apos;s saved abstract, gap, documents, and linked manuscripts.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                type="button"
                disabled={aiBusy}
                onClick={() => runProjectAi("gap_analyzer")}
              >
                Analyze research gaps
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={aiBusy}
                onClick={() => runProjectAi("strategist")}
              >
                {aiBusy ? "Analyzing..." : "Recommend next steps"}
              </PrimaryButton>
            </div>
          </div>

          {aiResult ? (
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 text-sm text-[var(--fg)] whitespace-pre-wrap">
              {aiResult}
            </div>
          ) : (
            <StateBlock
              state="empty"
              title="Run project analysis"
              description="Select one of the actions above to analyze limitations, hypotheses, or publication readiness."
            />
          )}
        </Panel>
      )}
    </div>
  );
}
