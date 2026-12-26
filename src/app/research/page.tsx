"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DemoBadge,
  Field,
  Modal,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
  statusTone,
} from "@/components/ui/primitives";
import { PlusIcon } from "@/components/ui/icons";
import {
  PROJECT_STATUSES,
  type ProjectStatus,
  type ResearchProject,
} from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

export default function ResearchProjectsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [domainFilter, setDomainFilter] = useState<string>("All");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("Idea");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [abstract, setAbstract] = useState("");
  const [researchGap, setResearchGap] = useState("");
  const [methodology, setMethodology] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [targetJournal, setTargetJournal] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{
    projects: ResearchProject[];
  }>({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error("Failed to load projects");
      return res.json();
    },
  });

  const projects = useMemo(() => data?.projects || [], [data?.projects]);
  const domains = useMemo(
    () => Array.from(new Set(projects.map((p) => p.domain).filter(Boolean))),
    [projects]
  );

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.project_code.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.toLowerCase().includes(q));
      const matchesStatus = statusFilter === "All" || p.status === statusFilter;
      const matchesDomain = domainFilter === "All" || p.domain === domainFilter;
      return matchesSearch && matchesStatus && matchesDomain;
    });
  }, [projects, search, statusFilter, domainFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setFormError("Project title must be at least 3 characters.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          domain: domain.trim() || "General",
          status,
          priority,
          abstract: abstract.trim(),
          research_gap: researchGap.trim(),
          methodology: methodology.trim(),
          keywords: parseCsvList(keywordsText),
          target_journal: targetJournal.trim(),
          start_date: new Date().toISOString().slice(0, 10),
          target_date: targetDate || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save project");
      }
      setTitle("");
      setDomain("");
      setAbstract("");
      setResearchGap("");
      setMethodology("");
      setKeywordsText("");
      setTargetJournal("");
      setTargetDate("");
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save project");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Research Projects
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Organize research ideas, problems, gaps, methodology, datasets, and logbook notes across every stage.
          </p>
        </div>
        <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
          <PlusIcon />
          <span>New research project</span>
        </PrimaryButton>
      </div>

      {/* Filters & view toggle */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Field id="proj-search" label="Search projects">
            <input
              id="proj-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Title, code (RES-...), or keyword"
              className={inputClassName}
            />
          </Field>

          <Field id="proj-status" label="Stage">
            <select
              id="proj-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="All">All stages</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field id="proj-domain" label="Research domain">
            <select
              id="proj-domain"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="All">All domains</option>
              {domains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={`flex-1 min-h-[44px] sm:min-h-[38px] rounded-md border text-xs font-medium ${
                viewMode === "grid"
                  ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
              }`}
            >
              Grid view
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`flex-1 min-h-[44px] sm:min-h-[38px] rounded-md border text-xs font-medium ${
                viewMode === "list"
                  ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
              }`}
            >
              List view
            </button>
          </div>
        </div>
      </Panel>

      {isLoading ? (
        <StateBlock
          state="loading"
          title="Loading research projects"
          description="Reading active projects and stage metadata."
        />
      ) : isError ? (
        <StateBlock
          state="error"
          title="Failed to load projects"
          description="Could not retrieve your projects list."
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <StateBlock
          state="empty"
          title={projects.length === 0 ? "No research projects yet" : "No projects match your filters"}
          description={
            projects.length === 0
              ? "Create your first research project to capture research gaps, methodology, and linked manuscripts."
              : "Adjust your search term, stage filter, or domain selection."
          }
          action={
            projects.length === 0 ? (
              <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
                Create first project
              </PrimaryButton>
            ) : (
              <SecondaryButton
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                  setDomainFilter("All");
                }}
              >
                Reset filters
              </SecondaryButton>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((proj) => (
            <Panel key={proj.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-code text-xs text-[var(--fg-muted)]">
                    {proj.project_code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {proj.is_demo && <DemoBadge />}
                    <StatusBadge label={proj.status} tone={statusTone(proj.status)} />
                  </div>
                </div>
                <Link
                  href={`/research/${proj.id}`}
                  className="mt-2.5 block text-base font-semibold text-[var(--fg)] hover:text-[var(--accent-text)] hover:underline"
                >
                  {proj.title}
                </Link>
                <p className="mt-1.5 text-xs text-[var(--fg-muted)] line-clamp-3">
                  {proj.abstract || proj.research_gap || "No abstract recorded yet."}
                </p>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2 text-xs text-[var(--fg-muted)]">
                <div className="flex items-center justify-between">
                  <span>Domain: {proj.domain}</span>
                  <span>Priority: {proj.priority}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Target: {formatDate(proj.target_date)}</span>
                  <Link
                    href={`/research/${proj.id}`}
                    className="font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Open dossier
                  </Link>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-xs text-[var(--fg-muted)]">
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Project Title</th>
                <th className="py-3 px-4 font-semibold">Domain</th>
                <th className="py-3 px-4 font-semibold">Stage</th>
                <th className="py-3 px-4 font-semibold">Target Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((proj) => (
                <tr key={proj.id} className="hover:bg-[var(--surface-2)]">
                  <td className="py-3 px-4 font-mono-code text-xs text-[var(--fg-muted)] whitespace-nowrap">
                    {proj.project_code}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/research/${proj.id}`}
                        className="font-medium text-[var(--fg)] hover:text-[var(--accent-text)] hover:underline"
                      >
                        {proj.title}
                      </Link>
                      {proj.is_demo && <DemoBadge />}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--fg-muted)]">
                    {proj.domain}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge label={proj.status} tone={statusTone(proj.status)} />
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--fg-muted)] whitespace-nowrap">
                    {formatDate(proj.target_date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Research Project"
        description="Capture the core problem, research gap, and methodology for a new study or research idea."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field id="new-proj-title" label="Project title">
            <input
              id="new-proj-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Quantized TinyML Artifact Rejection for Wearable PPG"
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="new-proj-domain" label="Research domain">
              <input
                id="new-proj-domain"
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="e.g. Biomedical AI"
                className={inputClassName}
              />
            </Field>
            <Field id="new-proj-status" label="Initial stage">
              <select
                id="new-proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className={inputClassName}
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="new-proj-priority" label="Priority">
              <select
                id="new-proj-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as "Low" | "Medium" | "High")
                }
                className={inputClassName}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </Field>
          </div>

          <Field id="new-proj-abstract" label="Abstract / summary">
            <textarea
              id="new-proj-abstract"
              rows={3}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              placeholder="Describe the objective and expected contribution..."
              className={inputClassName}
            />
          </Field>

          <Field id="new-proj-gap" label="Research gap">
            <textarea
              id="new-proj-gap"
              rows={2}
              value={researchGap}
              onChange={(e) => setResearchGap(e.target.value)}
              placeholder="What limitation in existing literature does this address?"
              className={inputClassName}
            />
          </Field>

          <Field id="new-proj-method" label="Methodology">
            <input
              id="new-proj-method"
              type="text"
              value={methodology}
              onChange={(e) => setMethodology(e.target.value)}
              placeholder="e.g. Experimental benchmarking, ablation study"
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="new-proj-kw" label="Keywords (comma-separated)">
              <input
                id="new-proj-kw"
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="TinyML, PPG, Edge"
                className={inputClassName}
              />
            </Field>
            <Field id="new-proj-journal" label="Target journal">
              <input
                id="new-proj-journal"
                type="text"
                value={targetJournal}
                onChange={(e) => setTargetJournal(e.target.value)}
                placeholder="Optional target venue"
                className={inputClassName}
              />
            </Field>
            <Field id="new-proj-date" label="Target completion">
              <input
                id="new-proj-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-[var(--danger-fg)]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Creating..." : "Create project"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
