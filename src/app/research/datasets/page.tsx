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
  StatusBadge,
  inputClassName,
  statusTone,
} from "@/components/ui/primitives";
import { PlusIcon } from "@/components/ui/icons";
import type { ResearchDataset, ResearchProject } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function DatasetsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [source, setSource] = useState("");
  const [format, setFormat] = useState("CSV");
  const [recordCount, setRecordCount] = useState("");
  const [license, setLicense] = useState("CC-BY-4.0");
  const [privacy, setPrivacy] = useState<"Public" | "Restricted" | "Internal" | "Confidential">("Internal");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<{ datasets: ResearchDataset[] }>({
    queryKey: ["datasets"],
    queryFn: () => fetch("/api/datasets").then((r) => r.json()),
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });

  const datasets = data?.datasets || [];
  const projects = projData?.projects || [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_name: name.trim(),
          project_id: projectId || null,
          source: source.trim(),
          format: format.trim() || "CSV",
          record_count: recordCount ? Number(recordCount) : null,
          license: license.trim(),
          privacy_level: privacy,
          description: description.trim(),
          repository_url: repoUrl.trim() || null,
          collection_date: new Date().toISOString().slice(0, 10),
        }),
      });
      setName("");
      setDescription("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Research Datasets
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Track dataset provenance, record counts, collection methods, privacy classification, and licenses.
          </p>
        </div>
        <PrimaryButton type="button" onClick={() => setOpen(true)}>
          <PlusIcon />
          <span>Register dataset</span>
        </PrimaryButton>
      </div>

      {isLoading ? (
        <StateBlock state="loading" title="Loading datasets" description="Retrieving dataset metadata." />
      ) : isError ? (
        <StateBlock state="error" title="Could not load datasets" description="Retry loading datasets." onRetry={() => refetch()} />
      ) : datasets.length === 0 ? (
        <StateBlock
          state="empty"
          title="No datasets registered"
          description="Register a dataset to link collection metadata and privacy levels to your research projects."
          action={<PrimaryButton type="button" onClick={() => setOpen(true)}>Register dataset</PrimaryButton>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => (
            <Panel key={ds.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-[var(--fg)]">{ds.dataset_name}</h2>
                    {ds.is_demo && <DemoBadge />}
                  </div>
                  <p className="mt-1 text-xs text-[var(--fg-muted)]">{ds.source || "Source unspecified"}</p>
                </div>
                <StatusBadge label={ds.privacy_level} tone={statusTone(ds.privacy_level)} />
              </div>
              <p className="text-sm text-[var(--fg-muted)]">{ds.description || "No description provided."}</p>
              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--fg-muted)]">
                <span>Format: {ds.format}</span>
                <span>Records: {ds.record_count?.toLocaleString() ?? "Unspecified"}</span>
                <span>License: {ds.license}</span>
                <span>Collected: {formatDate(ds.collection_date)}</span>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Register Research Dataset">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field id="ds-name" label="Dataset name">
            <input id="ds-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ds-project" label="Linked project">
              <select id="ds-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputClassName}>
                <option value="">Unassigned</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.project_code}: {p.title}</option>
                ))}
              </select>
            </Field>
            <Field id="ds-privacy" label="Privacy classification">
              <select id="ds-privacy" value={privacy} onChange={(e) => setPrivacy(e.target.value as typeof privacy)} className={inputClassName}>
                <option value="Public">Public</option>
                <option value="Internal">Internal</option>
                <option value="Restricted">Restricted</option>
                <option value="Confidential">Confidential</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="ds-format" label="Format">
              <input id="ds-format" type="text" value={format} onChange={(e) => setFormat(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="ds-records" label="Record count">
              <input id="ds-records" type="number" min={0} value={recordCount} onChange={(e) => setRecordCount(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="ds-license" label="License">
              <input id="ds-license" type="text" value={license} onChange={(e) => setLicense(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field id="ds-source" label="Source / acquisition bench">
            <input id="ds-source" type="text" value={source} onChange={(e) => setSource(e.target.value)} className={inputClassName} />
          </Field>
          <Field id="ds-repo" label="Repository URL (optional)">
            <input id="ds-repo" type="url" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://..." className={inputClassName} />
          </Field>
          <Field id="ds-desc" label="Description">
            <textarea id="ds-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save dataset"}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
