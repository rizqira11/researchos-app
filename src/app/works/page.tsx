"use client";

import React, { useMemo, useState } from "react";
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
  IP_CATEGORIES,
  IP_STATUSES,
  type IntellectualProperty,
  type IpCategory,
  type IpStatus,
  type ResearchProject,
} from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

export default function MyWorksPage() {
  const queryClient = useQueryClient();
  const [catFilter, setCatFilter] = useState("All");
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<IpCategory>("Software / Computer Program");
  const [status, setStatus] = useState<IpStatus>("Development");
  const [projectId, setProjectId] = useState("");
  const [creators, setCreators] = useState("");
  const [ownership, setOwnership] = useState("Individual");
  const [regNumber, setRegNumber] = useState("");
  const [license, setLicense] = useState("Apache-2.0");
  const [commStatus, setCommStatus] = useState("None");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<{
    works: IntellectualProperty[];
  }>({
    queryKey: ["works"],
    queryFn: () => fetch("/api/works").then((r) => r.json()),
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });

  const works = useMemo(() => data?.works || [], [data?.works]);
  const projects = projData?.projects || [];

  const filtered = useMemo(() => {
    if (catFilter === "All") return works;
    return works.filter((w) => w.category === catFilter);
  }, [works, catFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/works", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          registration_status: status,
          project_id: projectId || null,
          creators: parseCsvList(creators),
          ownership: ownership.trim(),
          registration_number: regNumber.trim() || null,
          license: license.trim() || null,
          commercialization_status: commStatus.trim() || "None",
          description: description.trim(),
          creation_date: new Date().toISOString().slice(0, 10),
        }),
      });
      setTitle("");
      setDescription("");
      setRegNumber("");
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["works"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Intellectual Property & Research Works
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage software, patents, copyright filings, industrial designs, prototypes, datasets, and academic books.
          </p>
        </div>
        <PrimaryButton type="button" onClick={() => setOpen(true)}>
          <PlusIcon />
          <span>Register IP / work</span>
        </PrimaryButton>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <Field id="ip-cat-filter" label="Filter by category">
          <select
            id="ip-cat-filter"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className={inputClassName}
          >
            <option value="All">All categories ({works.length})</option>
            {IP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {isLoading ? (
        <StateBlock state="loading" title="Loading IP portfolio" description="Retrieving registered works and patents." />
      ) : isError ? (
        <StateBlock state="error" title="Could not load works" description="Retry loading IP records." onRetry={() => refetch()} />
      ) : filtered.length === 0 ? (
        <StateBlock
          state="empty"
          title="No intellectual property works in this view"
          description="Record software libraries, copyright registrations, patents, prototypes, or books linked to your research."
          action={<PrimaryButton type="button" onClick={() => setOpen(true)}>Register first work</PrimaryButton>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((w) => (
            <Panel key={w.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[var(--accent-text)]">
                    {w.category}
                  </span>
                  <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-[var(--fg)]">{w.title}</h2>
                    {w.is_demo && <DemoBadge />}
                  </div>
                </div>
                <StatusBadge
                  label={w.registration_status}
                  tone={statusTone(w.registration_status)}
                />
              </div>

              <p className="text-xs text-[var(--fg-muted)]">
                {w.description || "No description provided."}
              </p>

              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--fg-muted)]">
                <span>Ownership: {w.ownership || "Unspecified"}</span>
                <span>License: {w.license || "Unspecified"}</span>
                <span>Reg. No: {w.registration_number || "Not filed"}</span>
                <span>Created: {formatDate(w.creation_date)}</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-[var(--fg-muted)]">
                  Commercialization: {w.commercialization_status}
                </span>
                <select
                  aria-label={`Registration status for ${w.title}`}
                  value={w.registration_status}
                  onChange={async (e) => {
                    await fetch(`/api/works/${w.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ registration_status: e.target.value }),
                    });
                    queryClient.invalidateQueries({ queryKey: ["works"] });
                  }}
                  className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)]"
                >
                  {IP_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Register Intellectual Property / Research Work">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field id="ip-title" label="Work title">
            <input id="ip-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ip-cat" label="Category">
              <select id="ip-cat" value={category} onChange={(e) => setCategory(e.target.value as IpCategory)} className={inputClassName}>
                {IP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field id="ip-status" label="Registration status">
              <select id="ip-status" value={status} onChange={(e) => setStatus(e.target.value as IpStatus)} className={inputClassName}>
                {IP_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ip-proj" label="Related project">
              <select id="ip-proj" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputClassName}>
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.project_code}: {p.title}</option>
                ))}
              </select>
            </Field>
            <Field id="ip-creators" label="Creators (comma-separated)">
              <input id="ip-creators" type="text" value={creators} onChange={(e) => setCreators(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="ip-own" label="Ownership">
              <input id="ip-own" type="text" value={ownership} onChange={(e) => setOwnership(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="ip-reg" label="Registration number">
              <input id="ip-reg" type="text" value={regNumber} onChange={(e) => setRegNumber(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="ip-lic" label="License">
              <input id="ip-lic" type="text" value={license} onChange={(e) => setLicense(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field id="ip-comm" label="Commercialization status">
            <input id="ip-comm" type="text" value={commStatus} onChange={(e) => setCommStatus(e.target.value)} className={inputClassName} />
          </Field>
          <Field id="ip-desc" label="Description">
            <textarea id="ip-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save work"}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
