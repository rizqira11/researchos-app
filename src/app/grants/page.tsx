"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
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
import type { ResearchProject } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface GrantItem {
  id: string;
  project_id: string | null;
  title: string;
  funder: string;
  scheme: string;
  deadline: string | null;
  max_budget: number | null;
  planned_budget: number | null;
  currency: string;
  eligibility_notes: string;
  status: string;
  proposal_summary: string;
}

export default function GrantsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [funder, setFunder] = useState("");
  const [scheme, setScheme] = useState("");
  const [deadline, setDeadline] = useState("");
  const [plannedBudget, setPlannedBudget] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [eligibility, setEligibility] = useState("");
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{ grants: GrantItem[] }>({
    queryKey: ["grants"],
    queryFn: () => fetch("/api/grants").then((r) => r.json()),
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });

  const grants = data?.grants || [];
  const projects = projData?.projects || [];

  async function handleScan2027() {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await fetch("/api/grants/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: 2027, autoSave: true, includeNationalWeb: true }),
      });
      const data = (await res.json()) as {
        scanned?: number;
        inserted?: number;
        skipped?: number;
        error?: string;
      };
      if (!res.ok) {
        setScanMsg(data.error || "Gagal memindai hibah 2027.");
      } else {
        setScanMsg(
          `Pindai hibah 2027 selesai: ${data.inserted ?? 0} hibah baru ditambahkan (${data.skipped ?? 0} sudah ada).`
        );
        queryClient.invalidateQueries({ queryKey: ["grants"] });
      }
    } catch {
      setScanMsg("Gagal menghubungi sumber hibah.");
    } finally {
      setScanning(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/grants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          funder: funder.trim(),
          scheme: scheme.trim(),
          deadline: deadline || null,
          planned_budget: plannedBudget ? Number(plannedBudget) : null,
          currency,
          eligibility_notes: eligibility.trim(),
          project_id: projectId || null,
        }),
      });
      setTitle("");
      setFunder("");
      setScheme("");
      setEligibility("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["grants"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Grant & Funding Intelligence
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Track funding schemes, eligibility requirements, submission deadlines, planned budgets, and proposal status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SecondaryButton type="button" onClick={handleScan2027} disabled={scanning}>
            {scanning ? "Scanning 2027..." : "Scan 2027 Grants"}
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => setOpen(true)}>
            <PlusIcon />
            <span>Track grant opportunity</span>
          </PrimaryButton>
        </div>
      </div>

      {scanMsg && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-xs text-[var(--fg)]">
          {scanMsg}
        </div>
      )}

      {isLoading ? (
        <StateBlock state="loading" title="Loading grants" description="Fetching tracked funding schemes." />
      ) : isError ? (
        <StateBlock state="error" title="Grants unavailable" description="Retry loading grants." onRetry={() => refetch()} />
      ) : grants.length === 0 ? (
        <StateBlock
          state="empty"
          title="No grant opportunities tracked yet"
          description="Add a national or international research grant (e.g. DRTPM, LPDP, BRIN, Horizon) to manage eligibility, deadlines, and budgets."
          action={<PrimaryButton type="button" onClick={() => setOpen(true)}>Add first grant</PrimaryButton>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {grants.map((g) => (
            <Panel key={g.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[var(--accent-text)]">
                    {g.funder || "Funder unspecified"} {g.scheme ? `· ${g.scheme}` : ""}
                  </span>
                  <h2 className="mt-0.5 text-base font-semibold text-[var(--fg)]">{g.title}</h2>
                </div>
                <StatusBadge label={g.status} tone={statusTone(g.status)} />
              </div>
              <p className="text-xs text-[var(--fg-muted)]">
                Eligibility: {g.eligibility_notes || "Not documented"}
              </p>
              {g.proposal_summary && (
                <p className="text-xs text-[var(--fg-subtle)] break-words">
                  {g.proposal_summary}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--fg-muted)]">
                <span>Deadline: {formatDate(g.deadline)}</span>
                <span className="font-mono-code">
                  Budget: {g.planned_budget !== null ? `${g.planned_budget.toLocaleString()} ${g.currency}` : "TBD"}
                </span>
              </div>
              <div className="flex justify-end">
                <select
                  aria-label={`Status for ${g.title}`}
                  value={g.status}
                  onChange={async (e) => {
                    await fetch("/api/grants", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: g.id, status: e.target.value }),
                    });
                    queryClient.invalidateQueries({ queryKey: ["grants"] });
                  }}
                  className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)]"
                >
                  <option value="Radar">Radar</option>
                  <option value="Drafting Proposal">Drafting Proposal</option>
                  <option value="Submitted">Submitted</option>
                  <option value="Awarded">Awarded</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Track Grant Opportunity">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field id="gr-title" label="Grant / proposal title">
            <input id="gr-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="gr-funder" label="Funder">
              <input id="gr-funder" type="text" value={funder} onChange={(e) => setFunder(e.target.value)} placeholder="e.g. Kemdikbudristek / BRIN / LPDP" className={inputClassName} />
            </Field>
            <Field id="gr-scheme" label="Scheme">
              <input id="gr-scheme" type="text" value={scheme} onChange={(e) => setScheme(e.target.value)} placeholder="e.g. Penelitian Dasar" className={inputClassName} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="gr-due" label="Deadline">
              <input id="gr-due" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="gr-budget" label="Planned budget">
              <input id="gr-budget" type="number" min={0} value={plannedBudget} onChange={(e) => setPlannedBudget(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="gr-cur" label="Currency">
              <select id="gr-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClassName}>
                <option value="IDR">IDR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </Field>
          </div>
          <Field id="gr-proj" label="Linked project">
            <select id="gr-proj" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputClassName}>
              <option value="">Unassigned</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.project_code}: {p.title}</option>
              ))}
            </select>
          </Field>
          <Field id="gr-elig" label="Eligibility notes">
            <textarea id="gr-elig" rows={2} value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="PI requirements, SINTA score threshold, institutional co-funding..." className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save grant"}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
