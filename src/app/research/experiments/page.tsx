"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DemoBadge,
  Field,
  Modal,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  inputClassName,
} from "@/components/ui/primitives";
import { PlusIcon } from "@/components/ui/icons";
import type { Experiment, ResearchDataset, ResearchProject } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function ExperimentsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [modelName, setModelName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [metricKey, setMetricKey] = useState("f1_score");
  const [metricVal, setMetricVal] = useState("");
  const [results, setResults] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<{ experiments: Experiment[] }>({
    queryKey: ["experiments"],
    queryFn: () => fetch("/api/experiments").then((r) => r.json()),
  });
  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });
  const { data: dsData } = useQuery<{ datasets: ResearchDataset[] }>({
    queryKey: ["datasets"],
    queryFn: () => fetch("/api/datasets").then((r) => r.json()),
  });

  const experiments = data?.experiments || [];
  const projects = projData?.projects || [];
  const datasets = dsData?.datasets || [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/experiments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          experiment_name: name.trim(),
          model_name: modelName.trim(),
          project_id: projectId || null,
          dataset_id: datasetId || null,
          metrics: metricVal ? { [metricKey]: metricVal } : {},
          results: results.trim(),
          notes: notes.trim(),
          experiment_date: new Date().toISOString().slice(0, 10),
        }),
      });
      setName("");
      setModelName("");
      setMetricVal("");
      setResults("");
      setNotes("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["experiments"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Experiment Log
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Record models, configurations, evaluation metrics, and reproducible experiment findings linked to your projects.
          </p>
        </div>
        <PrimaryButton type="button" onClick={() => setOpen(true)}>
          <PlusIcon />
          <span>Log experiment</span>
        </PrimaryButton>
      </div>

      {isLoading ? (
        <StateBlock state="loading" title="Loading experiments" description="Reading experiment logs." />
      ) : isError ? (
        <StateBlock state="error" title="Could not load experiments" description="Retry loading experiment records." onRetry={() => refetch()} />
      ) : experiments.length === 0 ? (
        <StateBlock
          state="empty"
          title="No experiments logged yet"
          description="Record your model configurations, metrics, and outcomes to ground your manuscripts."
          action={<PrimaryButton type="button" onClick={() => setOpen(true)}>Log first experiment</PrimaryButton>}
        />
      ) : (
        <div className="space-y-4">
          {experiments.map((exp) => (
            <Panel key={exp.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-code text-xs text-[var(--accent-text)] font-semibold">
                    {exp.experiment_code}
                  </span>
                  <h2 className="text-base font-semibold text-[var(--fg)]">{exp.experiment_name}</h2>
                  {exp.is_demo && <DemoBadge />}
                </div>
                <span className="text-xs text-[var(--fg-muted)]">
                  Model: {exp.model_name || "Unspecified"} · {formatDate(exp.experiment_date)}
                </span>
              </div>
              <p className="text-sm text-[var(--fg)]">{exp.results || "No results recorded."}</p>
              {Object.keys(exp.metrics).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(exp.metrics).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-mono-code text-[var(--fg)]"
                    >
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              )}
              {exp.notes && <p className="text-xs text-[var(--fg-muted)]">Notes: {exp.notes}</p>}
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Log Experiment Run">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field id="exp-name" label="Experiment title">
            <input id="exp-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="exp-proj" label="Research project">
              <select id="exp-proj" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputClassName}>
                <option value="">Unassigned</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.project_code}: {p.title}</option>
                ))}
              </select>
            </Field>
            <Field id="exp-ds" label="Dataset">
              <select id="exp-ds" value={datasetId} onChange={(e) => setDatasetId(e.target.value)} className={inputClassName}>
                <option value="">None</option>
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>{d.dataset_name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="exp-model" label="Model / method">
              <input id="exp-model" type="text" value={modelName} onChange={(e) => setModelName(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="exp-mkey" label="Primary metric key">
              <input id="exp-mkey" type="text" value={metricKey} onChange={(e) => setMetricKey(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="exp-mval" label="Metric value">
              <input id="exp-mval" type="text" value={metricVal} onChange={(e) => setMetricVal(e.target.value)} placeholder="e.g. 0.91" className={inputClassName} />
            </Field>
          </div>
          <Field id="exp-results" label="Observed results">
            <textarea id="exp-results" rows={2} value={results} onChange={(e) => setResults(e.target.value)} className={inputClassName} />
          </Field>
          <Field id="exp-notes" label="Notes">
            <input id="exp-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save experiment"}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
