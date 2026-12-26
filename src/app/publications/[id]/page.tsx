"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { MANUSCRIPT_STATUSES, type Manuscript, type ManuscriptStatus, type ResearchDocument } from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

export default function ManuscriptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [versionNote, setVersionNote] = useState("");
  const [reviewerName, setReviewerName] = useState("Reviewer 1");
  const [severity, setSeverity] = useState<"Critical" | "Major" | "Minor">("Major");
  const [commentText, setCommentText] = useState("");
  const [responseDraft, setResponseDraft] = useState<string | null>(null);
  const [aiReview, setAiReview] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editAltTitle, setEditAltTitle] = useState("");
  const [editAbstract, setEditAbstract] = useState("");
  const [editAuthors, setEditAuthors] = useState("");
  const [editCorresponding, setEditCorresponding] = useState("");
  const [editKeywords, setEditKeywords] = useState("");
  const [editType, setEditType] = useState("Original Research");
  const [editStatus, setEditStatus] = useState<ManuscriptStatus>("Idea");
  const [editJournal, setEditJournal] = useState("");
  const [editPublisher, setEditPublisher] = useState("");
  const [editQuartile, setEditQuartile] = useState("");
  const [editSubDate, setEditSubDate] = useState("");
  const [editPubDate, setEditPubDate] = useState("");
  const [editExtId, setEditExtId] = useState("");
  const [editDoi, setEditDoi] = useState("");
  const [editPubUrl, setEditPubUrl] = useState("");

  const { data: docsData } = useQuery<{ documents: ResearchDocument[] }>({
    queryKey: ["documents"],
    queryFn: () => fetch("/api/documents").then((r) => r.json()),
  });

  const { data, isLoading, isError, refetch } = useQuery<{
    manuscript: Manuscript;
  }>({
    queryKey: ["manuscript", id],
    queryFn: async () => {
      const res = await fetch(`/api/manuscripts/${id}`);
      if (!res.ok) throw new Error("Manuscript not found");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <StateBlock
        state="loading"
        title="Loading manuscript dossier"
        description="Retrieving versioning, reviewer comments, and checklist."
      />
    );
  }

  if (isError || !data?.manuscript) {
    return (
      <StateBlock
        state="error"
        title="Manuscript not found"
        description="This manuscript record may have been deleted."
        onRetry={() => refetch()}
      />
    );
  }

  const ms = data.manuscript;
  const currentResponse = responseDraft ?? ms.response_to_reviewer;
  const msFiles = (docsData?.documents || []).filter((d) => d.manuscript_id === id);

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileBusy(true);
    setFileNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("manuscriptId", id);
      if (ms.project_id) fd.append("projectId", ms.project_id);
      const res = await fetch("/api/manuscripts/extract", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setFileNotice(`Uploaded "${json.fileName}" (${json.extractionMethod}).`);
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (err) {
      setFileNotice(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setFileBusy(false);
    }
  }

  function openEditModal() {
    setEditTitle(ms.title);
    setEditAltTitle(ms.alternative_title || "");
    setEditAbstract(ms.abstract || "");
    setEditAuthors(ms.authors.join(", "));
    setEditCorresponding(ms.corresponding_author || "");
    setEditKeywords(ms.keywords.join(", "));
    setEditType(ms.manuscript_type || "Original Research");
    setEditStatus(ms.manuscript_status);
    setEditJournal(ms.target_journal_name || "");
    setEditPublisher(ms.target_publisher || "");
    setEditQuartile(ms.journal_quartile || "");
    setEditSubDate(ms.submission_date || "");
    setEditPubDate(ms.publication_date || "");
    setEditExtId(ms.manuscript_id_external || "");
    setEditDoi(ms.doi || "");
    setEditPubUrl(ms.publication_url || "");
    setEditOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editTitle.trim().length < 3) return;
    setEditSaving(true);
    try {
      await patchManuscript({
        title: editTitle.trim(),
        alternative_title: editAltTitle.trim() || null,
        abstract: editAbstract.trim(),
        authors: parseCsvList(editAuthors),
        corresponding_author: editCorresponding.trim(),
        keywords: parseCsvList(editKeywords),
        manuscript_type: editType,
        manuscript_status: editStatus,
        target_journal_name: editJournal.trim() || null,
        target_publisher: editPublisher.trim() || null,
        journal_quartile: editQuartile.trim() || null,
        submission_date: editSubDate || null,
        publication_date: editPubDate || null,
        manuscript_id_external: editExtId.trim() || null,
        doi: editDoi.trim() || null,
        publication_url: editPubUrl.trim() || null,
      });
      setEditOpen(false);
    } finally {
      setEditSaving(false);
    }
  }

  async function patchManuscript(payload: Record<string, unknown>) {
    await fetch(`/api/manuscripts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await queryClient.invalidateQueries({ queryKey: ["manuscript", id] });
    await queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
    await queryClient.invalidateQueries({ queryKey: ["overview"] });
  }

  async function runAiReview() {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "manuscript_reviewer",
          manuscriptId: id,
          prompt: `Evaluate the manuscript "${ms.title}" for structural completeness, clarity, and submission readiness.`,
        }),
      });
      const json = await res.json();
      setAiReview(json.answer || json.error);
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4 space-y-3">
        <div className="flex items-center gap-2 text-xs text-[var(--fg-muted)]">
          <Link href="/publications" className="hover:underline">
            Manuscripts
          </Link>
          <span>/</span>
          <span className="font-mono-code">v{ms.version}</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge
                label={ms.manuscript_status}
                tone={statusTone(ms.manuscript_status)}
              />
              <StatusBadge label={ms.manuscript_type} />
              {ms.is_demo && <DemoBadge />}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
              {ms.title}
            </h1>
            <p className="text-xs text-[var(--fg-muted)]">
              Target journal: {ms.target_journal_name || "Unassigned"}
              {ms.journal_quartile ? ` (${ms.journal_quartile})` : ""} · External ID:{" "}
              <span className="font-mono-code">
                {ms.manuscript_id_external || "Not assigned"}
              </span>
              {ms.doi ? ` · DOI: ${ms.doi}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <label htmlFor="ms-status-edit" className="sr-only">
              Update manuscript status
            </label>
            <select
              id="ms-status-edit"
              value={ms.manuscript_status}
              onChange={(e) =>
                patchManuscript({ manuscript_status: e.target.value })
              }
              className="min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)]"
            >
              {MANUSCRIPT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <SecondaryButton type="button" onClick={openEditModal}>
              Edit manuscript
            </SecondaryButton>
            <Link
              href="/publications/submissions"
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Track in Submissions
            </Link>
            <SecondaryButton
              type="button"
              onClick={async () => {
                await fetch(`/api/manuscripts/${id}`, { method: "DELETE" });
                router.push("/publications");
              }}
            >
              Archive
            </SecondaryButton>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">Abstract & Authors</h2>
            <p className="text-sm text-[var(--fg)] whitespace-pre-line">
              {ms.abstract || "No abstract added yet."}
            </p>
            <p className="text-xs text-[var(--fg-muted)]">
              Authors: {ms.authors.length > 0 ? ms.authors.join(", ") : "Unspecified"} · Corresponding: {ms.corresponding_author || "Unspecified"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ms.keywords.map((k) => (
                <span
                  key={k}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--fg)]"
                >
                  {k}
                </span>
              ))}
            </div>
          </Panel>

          {/* Reviewer comments & Response-to-Reviewer */}
          <Panel className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Reviewer Comments & Response Matrix
            </h2>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!commentText.trim()) return;
                await patchManuscript({
                  add_reviewer_comment: {
                    reviewer: reviewerName,
                    severity,
                    comment: commentText.trim(),
                  },
                });
                setCommentText("");
              }}
              className="space-y-2.5 border-b border-[var(--border-subtle)] pb-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Field id="rc-name" label="Reviewer">
                  <input
                    id="rc-name"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field id="rc-sev" label="Severity">
                  <select
                    id="rc-sev"
                    value={severity}
                    onChange={(e) =>
                      setSeverity(e.target.value as "Critical" | "Major" | "Minor")
                    }
                    className={inputClassName}
                  >
                    <option value="Critical">Critical</option>
                    <option value="Major">Major</option>
                    <option value="Minor">Minor</option>
                  </select>
                </Field>
              </div>
              <Field id="rc-text" label="Reviewer comment">
                <textarea
                  id="rc-text"
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Record reviewer feedback verbatim..."
                  className={inputClassName}
                />
              </Field>
              <SecondaryButton type="submit">Add reviewer comment</SecondaryButton>
            </form>

            {ms.reviewer_comments.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">
                No reviewer comments logged yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {ms.reviewer_comments.map((rc) => (
                  <li
                    key={rc.id}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--fg)]">
                        {rc.reviewer} (Round {rc.round} · {rc.severity})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = ms.reviewer_comments.map((item) =>
                            item.id === rc.id
                              ? {
                                  ...item,
                                  status: item.status === "Open" ? "Addressed" : "Open",
                                }
                              : item
                          );
                          patchManuscript({ reviewer_comments: updated });
                        }}
                        className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
                      >
                        {rc.status === "Open" ? "Mark Addressed" : "Reopen"}
                      </button>
                    </div>
                    <p className="text-[var(--fg)]">{rc.comment}</p>
                    <StatusBadge label={rc.status} tone={statusTone(rc.status === "Addressed" ? "Completed" : "Warning")} />
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2 pt-2">
              <Field id="resp-reviewer" label="Response-to-reviewer document draft">
                <textarea
                  id="resp-reviewer"
                  rows={4}
                  value={currentResponse}
                  onChange={(e) => setResponseDraft(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <PrimaryButton
                type="button"
                onClick={() => patchManuscript({ response_to_reviewer: currentResponse })}
              >
                Save response draft
              </PrimaryButton>
            </div>
          </Panel>

          {/* AI Manuscript Evaluation */}
          <Panel className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[var(--fg)]">
                  AI Manuscript Evaluation
                </h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  Checks abstract length, checklist completeness, and open review items without inventing metrics.
                </p>
              </div>
              <PrimaryButton type="button" disabled={aiBusy} onClick={runAiReview}>
                {aiBusy ? "Evaluating..." : "Evaluate manuscript"}
              </PrimaryButton>
            </div>
            {aiReview && (
              <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-4 text-sm whitespace-pre-wrap text-[var(--fg)]">
                {aiReview}
              </div>
            )}
          </Panel>
        </div>

        {/* Right rail: Files, Checklist & Versioning */}
        <div className="lg:col-span-5 space-y-6">
          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Manuscript Files (Cloud Archive)
            </h2>
            <Field
              id="ms-attach-file"
              label="Upload manuscript or revision file (PDF, DOCX, TXT, Image)"
            >
              <input
                id="ms-attach-file"
                type="file"
                accept=".pdf,.docx,.txt,.md,image/*"
                disabled={fileBusy}
                onChange={handleAttachFile}
                className="block w-full text-xs text-[var(--fg)] file:mr-3 file:rounded-md file:border file:border-[var(--border)] file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--fg)]"
              />
            </Field>
            {fileBusy && (
              <p className="text-xs text-[var(--accent-text)]">Uploading to cloud storage...</p>
            )}
            {fileNotice && (
              <p role="status" className="text-xs text-[var(--success-fg)]">
                {fileNotice}
              </p>
            )}
            {msFiles.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">
                No manuscript files uploaded yet.
              </p>
            ) : (
              <ul className="space-y-2 pt-1">
                {msFiles.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--fg)] truncate">
                        {f.document_name}
                      </p>
                      <p className="text-[11px] text-[var(--fg-muted)]">
                        v{f.version} · {formatDate(f.created_at)}
                      </p>
                    </div>
                    <a
                      href={`/api/manuscripts/file?id=${encodeURIComponent(f.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 font-medium text-[var(--accent-text)] hover:underline"
                    >
                      Open / Download
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Submission Checklist
            </h2>
            {ms.submission_checklist.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No checklist items configured.</p>
            ) : (
              <ul className="space-y-2">
                {ms.submission_checklist.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-sm">
                    <input
                      id={`chk-${item.id}`}
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => {
                        const updated = ms.submission_checklist.map((c) =>
                          c.id === item.id ? { ...c, checked: !c.checked } : c
                        );
                        patchManuscript({ submission_checklist: updated });
                      }}
                      className="mt-1 h-4 w-4 accent-[var(--accent)]"
                    />
                    <label
                      htmlFor={`chk-${item.id}`}
                      className={item.checked ? "line-through text-[var(--fg-muted)]" : "text-[var(--fg)]"}
                    >
                      {item.label}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Versioning & Revision History
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!versionNote.trim()) return;
                await patchManuscript({ bump_version_summary: versionNote.trim() });
                setVersionNote("");
              }}
              className="flex gap-2"
            >
              <label htmlFor="ver-note" className="sr-only">
                New version summary
              </label>
              <input
                id="ver-note"
                type="text"
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder={`Record v${ms.version + 1} changes...`}
                className={inputClassName}
              />
              <SecondaryButton type="submit">Log v{ms.version + 1}</SecondaryButton>
            </form>

            <ul className="space-y-2">
              {ms.revision_history.map((rev) => (
                <li
                  key={rev.version}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs"
                >
                  <div className="flex justify-between font-semibold text-[var(--fg)]">
                    <span className="font-mono-code">Version {rev.version}</span>
                    <span className="font-mono-code text-[var(--fg-muted)]">
                      {formatDate(rev.date)}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--fg-muted)]">{rev.summary}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Manuscript Details"
        description="Update title, abstract, authors, dates, target journal, or publication identifiers."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Field id="ed-title" label="Manuscript title">
            <input
              id="ed-title"
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <Field id="ed-alt" label="Alternative title (optional)">
            <input
              id="ed-alt"
              type="text"
              value={editAltTitle}
              onChange={(e) => setEditAltTitle(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <Field id="ed-abs" label="Abstract / description">
            <textarea
              id="ed-abs"
              rows={4}
              value={editAbstract}
              onChange={(e) => setEditAbstract(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ed-authors" label="Authors (comma-separated)">
              <input
                id="ed-authors"
                type="text"
                value={editAuthors}
                onChange={(e) => setEditAuthors(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-corr" label="Corresponding author">
              <input
                id="ed-corr"
                type="text"
                value={editCorresponding}
                onChange={(e) => setEditCorresponding(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>

          <Field id="ed-kw" label="Keywords (comma-separated)">
            <input
              id="ed-kw"
              type="text"
              value={editKeywords}
              onChange={(e) => setEditKeywords(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ed-type" label="Manuscript type">
              <select
                id="ed-type"
                value={editType}
                onChange={(e) => setEditType(e.target.value)}
                className={inputClassName}
              >
                <option value="Original Research">Original Research</option>
                <option value="Review Article">Review Article</option>
                <option value="Short Communication">Short Communication</option>
                <option value="Technical Note">Technical Note</option>
                <option value="Survey">Survey</option>
              </select>
            </Field>
            <Field id="ed-status" label="Status">
              <select
                id="ed-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ManuscriptStatus)}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="ed-journal" label="Target journal">
              <input
                id="ed-journal"
                type="text"
                value={editJournal}
                onChange={(e) => setEditJournal(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-pub" label="Publisher">
              <input
                id="ed-pub"
                type="text"
                value={editPublisher}
                onChange={(e) => setEditPublisher(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-rank" label="Quartile / SINTA rank">
              <input
                id="ed-rank"
                type="text"
                value={editQuartile}
                onChange={(e) => setEditQuartile(e.target.value)}
                placeholder="Q1 / SINTA 1"
                className={inputClassName}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ed-subdate" label="Submission date">
              <input
                id="ed-subdate"
                type="date"
                value={editSubDate}
                onChange={(e) => setEditSubDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-pubdate" label="Publication date">
              <input
                id="ed-pubdate"
                type="date"
                value={editPubDate}
                onChange={(e) => setEditPubDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="ed-extid" label="External Manuscript ID">
              <input
                id="ed-extid"
                type="text"
                value={editExtId}
                onChange={(e) => setEditExtId(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-doi" label="DOI">
              <input
                id="ed-doi"
                type="text"
                value={editDoi}
                onChange={(e) => setEditDoi(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="ed-url" label="Publication URL">
              <input
                id="ed-url"
                type="url"
                value={editPubUrl}
                onChange={(e) => setEditPubUrl(e.target.value)}
                placeholder="https://..."
                className={inputClassName}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setEditOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={editSaving}>
              {editSaving ? "Saving..." : "Save changes"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
