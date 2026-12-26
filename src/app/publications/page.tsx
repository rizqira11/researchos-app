"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  MANUSCRIPT_STATUSES,
  type Journal,
  type Manuscript,
  type ManuscriptStatus,
  type ResearchProject,
} from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

// Grouped stages that match the dashboard totals
const STATUS_GROUPS: Record<string, string[]> = {
  "Review & Revision": ["Under Review", "Revision"],
  "Accepted & Published": ["Accepted", "In Production", "Published"],
};

export default function PublicationsPage() {
  return (
    <Suspense>
      <FilteredManuscripts />
    </Suspense>
  );
}

function FilteredManuscripts() {
  const status = useSearchParams().get("status") ?? "";
  const known = Object.hasOwn(STATUS_GROUPS, status) || (MANUSCRIPT_STATUSES as readonly string[]).includes(status);
  const initialStatus = known ? status : "All";
  return <ManuscriptsView key={initialStatus} initialStatus={initialStatus} />;
}

function ManuscriptsView({ initialStatus }: { initialStatus: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"all" | "published">("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [manuscriptType, setManuscriptType] = useState("Original Research");
  const [status, setStatus] = useState<ManuscriptStatus>("Idea");
  const [targetJournalId, setTargetJournalId] = useState("");
  const [customJournalName, setCustomJournalName] = useState("");
  const [abstract, setAbstract] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [authorsText, setAuthorsText] = useState("");
  const [doi, setDoi] = useState("");
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{
    document_name: string;
    storage_path: string;
    extracted_text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{ manuscripts: Manuscript[] }>({
    queryKey: ["manuscripts"],
    queryFn: async () => {
      const res = await fetch("/api/manuscripts");
      if (!res.ok) throw new Error("Failed to load manuscripts");
      return res.json();
    },
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });

  const { data: journalData } = useQuery<{ journals: Journal[] }>({
    queryKey: ["journals"],
    queryFn: () => fetch("/api/journals").then((r) => r.json()),
  });

  const manuscripts = useMemo(() => data?.manuscripts || [], [data?.manuscripts]);
  const projects = projData?.projects || [];
  const journals = journalData?.journals || [];

  const filtered = useMemo(() => {
    return manuscripts.filter((m) => {
      if (tab === "published" && m.manuscript_status !== "Published") return false;
      if (statusFilter !== "All" && !(STATUS_GROUPS[statusFilter] ?? [statusFilter]).includes(m.manuscript_status)) return false;
      const q = search.toLowerCase();
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !(m.target_journal_name || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [manuscripts, tab, statusFilter, search]);

  async function handleFileExtract(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadBusy(true);
    setErrorMsg(null);
    setUploadNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/manuscripts/extract", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");

      setUploadedFile({
        document_name: json.fileName,
        storage_path: json.storagePath,
        extracted_text: json.extractedExcerpt || "",
      });

      if (json.detected?.title) setTitle(json.detected.title);
      if (json.detected?.abstract) setAbstract(json.detected.abstract);
      if (Array.isArray(json.detected?.authors) && json.detected.authors.length > 0) {
        setAuthorsText(json.detected.authors.join(", "));
      }
      if (Array.isArray(json.detected?.keywords) && json.detected.keywords.length > 0) {
        setKeywordsText(json.detected.keywords.join(", "));
      }

      setUploadNotice(
        `Uploaded "${json.fileName}" (${json.extractionMethod}). Review auto-detected title, authors, abstract, and keywords below before saving.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "File extraction failed");
    } finally {
      setUploadBusy(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setErrorMsg("Manuscript title must be at least 3 characters.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const chosenJournal = journals.find((j) => j.id === targetJournalId);
      const res = await fetch("/api/manuscripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          project_id: projectId || null,
          manuscript_type: manuscriptType,
          manuscript_status: status,
          target_journal_id: chosenJournal?.id || null,
          target_journal_name:
            chosenJournal?.journal_name || customJournalName.trim() || null,
          target_publisher: chosenJournal?.publisher || null,
          journal_quartile: chosenJournal?.quartile || null,
          abstract: abstract.trim(),
          keywords: parseCsvList(keywordsText),
          authors: parseCsvList(authorsText),
          doi: doi.trim() || null,
          uploaded_file: uploadedFile,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not create manuscript");
      }
      setTitle("");
      setAbstract("");
      setKeywordsText("");
      setAuthorsText("");
      setDoi("");
      setUploadedFile(null);
      setUploadNotice(null);
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Manuscripts & Publications
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage drafting, internal review, submission checklists, reviewer comments, and published DOIs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/publications/submissions"
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
          >
            Submission Tracker
          </Link>
          <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
            <PlusIcon />
            <span>New manuscript</span>
          </PrimaryButton>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Publication filter tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "all"}
            onClick={() => setTab("all")}
            className={`min-h-[44px] sm:min-h-[36px] rounded-md px-3.5 text-xs font-medium ${
              tab === "all"
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            }`}
          >
            All Manuscripts ({manuscripts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "published"}
            onClick={() => setTab("published")}
            className={`min-h-[44px] sm:min-h-[36px] rounded-md px-3.5 text-xs font-medium ${
              tab === "published"
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            }`}
          >
            Published Papers ({manuscripts.filter((m) => m.manuscript_status === "Published").length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="ms-search" className="sr-only">
            Search manuscripts
          </label>
          <input
            id="ms-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or journal..."
            className={inputClassName}
          />
          <label htmlFor="ms-status" className="sr-only">
            Filter by manuscript status
          </label>
          <select
            id="ms-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputClassName}
          >
            <option value="All">All statuses</option>
            {[...Object.keys(STATUS_GROUPS), ...MANUSCRIPT_STATUSES].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <StateBlock
          state="loading"
          title="Loading manuscripts"
          description="Fetching manuscript drafts and submission states."
        />
      ) : isError ? (
        <StateBlock
          state="error"
          title="Could not load manuscripts"
          description="Check the local server connection and try again."
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <StateBlock
          state="empty"
          title="No manuscripts match this view"
          description="Create a manuscript record to track versions, target journals, and peer-review responses."
          action={
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              Create manuscript
            </PrimaryButton>
          }
        />
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-xs text-[var(--fg-muted)]">
                <th className="py-3 px-4 font-semibold">Manuscript</th>
                <th className="py-3 px-4 font-semibold">Target Journal</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Submission Date</th>
                <th className="py-3 px-4 font-semibold">Version</th>
                <th className="py-3 px-4 font-semibold">Last Update</th>
                <th className="py-3 px-4 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((ms) => (
                <tr key={ms.id} className="hover:bg-[var(--surface-2)]">
                  <td className="py-3.5 px-4 max-w-md">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/publications/${ms.id}`}
                        className="font-medium text-[var(--fg)] hover:text-[var(--accent-text)] hover:underline"
                      >
                        {ms.title}
                      </Link>
                      {ms.is_demo && <DemoBadge />}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                      {ms.manuscript_type}
                      {ms.project_title ? ` · Project: ${ms.project_title}` : ""}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--fg)]">
                    <p>{ms.target_journal_name || "Unassigned"}</p>
                    {ms.journal_quartile && (
                      <p className="text-[var(--fg-muted)]">{ms.journal_quartile}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge
                      label={ms.manuscript_status}
                      tone={statusTone(ms.manuscript_status)}
                    />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--fg-muted)] whitespace-nowrap">
                    {formatDate(ms.submission_date)}
                  </td>
                  <td className="py-3.5 px-4 font-mono-code text-xs text-[var(--fg-muted)]">
                    v{ms.version}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--fg-muted)] whitespace-nowrap">
                    {formatDate(ms.updated_at)}
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <Link
                      href={`/publications/${ms.id}`}
                      className="font-medium text-[var(--accent-text)] hover:underline"
                    >
                      Open / Edit
                    </Link>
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
        title="New Manuscript Record"
        description="Link a manuscript to a research project and target journal."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-3.5 space-y-2">
            <Field
              id="new-ms-file"
              label="Upload manuscript file (PDF, DOCX, TXT, or scanned image)"
              hint="Stores the file in your private cloud storage and auto-detects title, authors, abstract, and keywords."
            >
              <input
                id="new-ms-file"
                type="file"
                accept=".pdf,.docx,.txt,.md,image/*"
                disabled={uploadBusy}
                onChange={handleFileExtract}
                className="block w-full text-xs text-[var(--fg)] file:mr-3 file:rounded-md file:border file:border-[var(--border)] file:bg-[var(--surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--fg)] hover:file:bg-[var(--border-subtle)]"
              />
            </Field>
            {uploadBusy && (
              <p className="text-xs text-[var(--accent-text)]">
                Uploading file and extracting title, authors, and abstract...
              </p>
            )}
            {uploadNotice && (
              <p role="status" className="text-xs text-[var(--success-fg)]">
                {uploadNotice}
              </p>
            )}
          </div>

          <Field id="new-ms-title" label="Manuscript title">
            <input
              id="new-ms-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="new-ms-proj" label="Linked research project">
              <select
                id="new-ms-proj"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={inputClassName}
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_code}: {p.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="new-ms-journal" label="Target journal">
              {journals.length > 0 ? (
                <div className="space-y-2">
                  <select
                    id="new-ms-journal"
                    value={targetJournalId}
                    onChange={(e) => {
                      setTargetJournalId(e.target.value);
                      const found = journals.find((j) => j.id === e.target.value);
                      if (found) setCustomJournalName(found.journal_name);
                    }}
                    className={inputClassName}
                  >
                    <option value="">Type custom journal name below...</option>
                    {journals.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.journal_name} ({j.quartile})
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Custom target journal name"
                    type="text"
                    value={customJournalName}
                    onChange={(e) => {
                      setCustomJournalName(e.target.value);
                      if (targetJournalId) setTargetJournalId("");
                    }}
                    placeholder="Or type target journal name..."
                    className={inputClassName}
                  />
                </div>
              ) : (
                <input
                  id="new-ms-journal"
                  type="text"
                  value={customJournalName}
                  onChange={(e) => setCustomJournalName(e.target.value)}
                  placeholder="e.g. IEEE Access, Computers & Security"
                  className={inputClassName}
                />
              )}
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="new-ms-type" label="Manuscript type">
              <select
                id="new-ms-type"
                value={manuscriptType}
                onChange={(e) => setManuscriptType(e.target.value)}
                className={inputClassName}
              >
                <option value="Original Research">Original Research</option>
                <option value="Review Article">Review Article</option>
                <option value="Short Communication">Short Communication</option>
                <option value="Technical Note">Technical Note</option>
                <option value="Survey">Survey</option>
              </select>
            </Field>
            <Field id="new-ms-status" label="Current status">
              <select
                id="new-ms-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ManuscriptStatus)}
                className={inputClassName}
              >
                {MANUSCRIPT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field id="new-ms-abs" label="Abstract">
            <textarea
              id="new-ms-abs"
              rows={3}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="new-ms-authors" label="Authors (comma-separated)">
              <input
                id="new-ms-authors"
                type="text"
                value={authorsText}
                onChange={(e) => setAuthorsText(e.target.value)}
                placeholder="Author One, Author Two"
                className={inputClassName}
              />
            </Field>
            <Field id="new-ms-kw" label="Keywords (comma-separated)">
              <input
                id="new-ms-kw"
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="PPG, TinyML, Quantization"
                className={inputClassName}
              />
            </Field>
          </div>

          <Field id="new-ms-doi" label="DOI (if already published)">
            <input
              id="new-ms-doi"
              type="text"
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
              placeholder="10.xxxx/..."
              className={inputClassName}
            />
          </Field>

          {errorMsg && (
            <p role="alert" className="text-xs text-[var(--danger-fg)]">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save manuscript"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
