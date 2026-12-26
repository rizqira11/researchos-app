"use client";

import { t } from "@/lib/i18n";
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
  MANUSCRIPT_STATUSES,
  type Journal,
  type Manuscript,
  type ManuscriptStatus,
  type Submission,
} from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function SubmissionsTrackerPage() {
  const queryClient = useQueryClient();
  const [newOpen, setNewOpen] = useState(false);
  const [eventSub, setEventSub] = useState<Submission | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [pageSize, setPageSize] = useState<"5" | "10" | "all">("10");

  const [manuscriptId, setManuscriptId] = useState("");
  const [journalId, setJournalId] = useState("");
  const [customJournalName, setCustomJournalName] = useState("");
  const [extId, setExtId] = useState("");
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [subError, setSubError] = useState<string | null>(null);

  const [newStatus, setNewStatus] = useState<ManuscriptStatus>("Under Review");
  const [eventType, setEventType] = useState("Editorial Update");
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [eventDesc, setEventDesc] = useState("");
  const [revDeadline, setRevDeadline] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<{
    submissions: Submission[];
  }>({
    queryKey: ["submissions"],
    queryFn: () => fetch("/api/submissions").then((r) => r.json()),
  });

  const { data: msData } = useQuery<{ manuscripts: Manuscript[] }>({
    queryKey: ["manuscripts"],
    queryFn: () => fetch("/api/manuscripts").then((r) => r.json()),
  });

  const { data: journalData } = useQuery<{ journals: Journal[] }>({
    queryKey: ["journals"],
    queryFn: () => fetch("/api/journals").then((r) => r.json()),
  });

  const submissions = useMemo(() => data?.submissions || [], [data?.submissions]);
  const manuscripts = msData?.manuscripts || [];
  const journals = journalData?.journals || [];

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: submissions.length,
      Submitted: 0,
      "Under Review": 0,
      Revision: 0,
      Accepted: 0,
      Published: 0,
      Rejected: 0,
    };
    for (const s of submissions) {
      if (s.current_status in counts) {
        counts[s.current_status] += 1;
      }
    }
    return counts;
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== "All" && s.current_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (s.manuscript_title || "").toLowerCase().includes(q) ||
        s.journal_name.toLowerCase().includes(q) ||
        (s.manuscript_id_external || "").toLowerCase().includes(q) ||
        s.current_status.toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, statusFilter]);

  const visibleSubmissions = useMemo(() => {
    if (pageSize === "all") return filteredSubmissions;
    return filteredSubmissions.slice(0, Number(pageSize));
  }, [filteredSubmissions, pageSize]);

  async function handleRecordSubmission(e: React.FormEvent) {
    e.preventDefault();
    if (!manuscriptId) {
      setSubError("Select a manuscript first.");
      return;
    }
    const chosenJournal = journals.find((j) => j.id === journalId);
    const resolvedJournalName =
      chosenJournal?.journal_name || customJournalName.trim();
    if (resolvedJournalName.length < 2) {
      setSubError("Select a saved journal or type the target journal name.");
      return;
    }
    setBusy(true);
    setSubError(null);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manuscript_id: manuscriptId,
          journal_id: chosenJournal?.id || null,
          journal_name: resolvedJournalName,
          manuscript_id_external: extId.trim() || null,
          submission_date: subDate,
          current_status: "Submitted",
          notes: notes.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not record submission");
      }
      setNewOpen(false);
      setJournalId("");
      setCustomJournalName("");
      setExtId("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["submissions"] });
      await queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } catch (err) {
      setSubError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  async function handleAppendEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventSub) return;
    setBusy(true);
    try {
      await fetch(`/api/submissions/${eventSub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_status: newStatus,
          event_type: eventType.trim() || "Status Update",
          event_date: eventDate,
          description: eventDesc.trim(),
          revision_deadline: revDeadline || null,
        }),
      });
      setEventSub(null);
      setEventDesc("");
      setRevDeadline("");
      await queryClient.invalidateQueries({ queryKey: ["submissions"] });
      await queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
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
            Submission Tracker
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Every status change appends an immutable event to the submission audit trail so historical peer-review dates are never lost.
          </p>
        </div>
        <PrimaryButton type="button" onClick={() => setNewOpen(true)}>
          <PlusIcon />
          <span>Record submission</span>
        </PrimaryButton>
      </div>

      {/* Submission Intelligence summary */}
      {submissions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Panel className="p-4 space-y-1">
            <p className="text-xs font-medium text-[var(--fg-muted)]">
              Submission Performance
            </p>
            <p className="text-lg font-semibold tabular-nums text-[var(--fg)]">
              {submissions.length} tracked ·{" "}
              {submissions.filter((s) => s.current_status === "Published" || s.current_status === "Accepted").length}{" "}
              accepted ·{" "}
              {submissions.filter((s) => s.current_status === "Rejected").length} rejected
            </p>
          </Panel>
          <Panel className="p-4 space-y-1">
            <p className="text-xs font-medium text-[var(--fg-muted)]">
              Active Revisions & Deadlines
            </p>
            <p className="text-lg font-semibold tabular-nums text-[var(--fg)]">
              {submissions.filter((s) => s.current_status === "Revision").length} in revision
            </p>
          </Panel>
          <Panel className="p-4 space-y-1">
            <p className="text-xs font-medium text-[var(--fg-muted)]">
              Journal Switching & Lessons
            </p>
            <p className="text-xs text-[var(--fg-muted)]">
              Log rejection lessons in{" "}
              <Link href="/operations" className="text-[var(--accent-text)] hover:underline">
                Research Memory
              </Link>{" "}
              or re-match rejected papers in{" "}
              <Link href="/journals" className="text-[var(--accent-text)] hover:underline">
                Journal Finder
              </Link>
              .
            </p>
          </Panel>
        </div>
      )}

      {/* Search, Status Filter & Show Limit Controls */}
      <Panel className="p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter submissions by status">
          {(
            [
              "All",
              "Submitted",
              "Under Review",
              "Revision",
              "Accepted",
              "Published",
              "Rejected",
            ] as const
          ).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(st)}
                className={`min-h-[40px] sm:min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold border border-[var(--accent-text)]"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                }`}
              >
                {st} ({statusCounts[st] ?? 0})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-8">
            <Field id="sub-search" label="Search submissions">
              <input
                id="sub-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by manuscript title, journal name, status, or ID..."
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="sm:col-span-4">
            <Field id="sub-limit" label="Show entries">
              <select
                id="sub-limit"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as "5" | "10" | "all")}
                className={inputClassName}
              >
                <option value="5">Show 5</option>
                <option value="10">Show 10</option>
                <option value="all">Show All ({filteredSubmissions.length})</option>
              </select>
            </Field>
          </div>
        </div>
        {filteredSubmissions.length > 0 && (
          <p className="text-xs text-[var(--fg-muted)]">
            Showing {visibleSubmissions.length} of {filteredSubmissions.length} matching submission(s)
            {statusFilter !== "All" ? ` in "${statusFilter}"` : ""}.
          </p>
        )}
      </Panel>

      {isLoading ? (
        <StateBlock
          state="loading"
          title="Loading submission history"
          description="Retrieving submissions and event timelines."
        />
      ) : isError ? (
        <StateBlock
          state="error"
          title="Could not load submissions"
          description="Retry fetching submission records."
          onRetry={() => refetch()}
        />
      ) : visibleSubmissions.length === 0 ? (
        <StateBlock
          state="empty"
          title={
            submissions.length === 0
              ? "No submissions recorded yet"
              : "No submissions match your search"
          }
          description={
            submissions.length === 0
              ? "Record a manuscript submission to track technical checks, peer review, revisions, and decisions."
              : "Clear or broaden your search query to view all tracked submissions."
          }
          action={
            submissions.length === 0 ? (
              <PrimaryButton type="button" onClick={() => setNewOpen(true)}>
                Record first submission
              </PrimaryButton>
            ) : (
              <SecondaryButton
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("All");
                }}
              >
                Reset filters
              </SecondaryButton>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {visibleSubmissions.map((sub) => (
            <Panel key={sub.id} className="p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge
                      label={sub.current_status}
                      tone={statusTone(sub.current_status)}
                    />
                    <span className="font-mono-code text-xs text-[var(--fg-muted)]">
                      Round {sub.submission_round}
                    </span>
                    {sub.manuscript_id_external && (
                      <span className="font-mono-code text-xs text-[var(--fg-muted)]">
                        ID: {sub.manuscript_id_external}
                      </span>
                    )}
                    {sub.is_demo && <DemoBadge />}
                  </div>
                  <Link
                    href={`/publications/${sub.manuscript_id}`}
                    className="block text-base font-semibold text-[var(--fg)] hover:text-[var(--accent-text)] hover:underline"
                  >
                    {sub.manuscript_title || "Linked Manuscript"}
                  </Link>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Journal: {sub.journal_name} · Submitted: {formatDate(sub.submission_date)}
                    {sub.revision_deadline
                      ? ` · Revision deadline: ${formatDate(sub.revision_deadline)}`
                      : ""}
                  </p>
                </div>

                <SecondaryButton
                  type="button"
                  onClick={() => {
                    setEventSub(sub);
                    setNewStatus(sub.current_status);
                  }}
                >
                  Log status update
                </SecondaryButton>
              </div>

              {/* Immutable chronological timeline */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)] mb-2.5">
                  Historical Event Trail ({sub.events.length})
                </p>
                <ol className="space-y-2.5 border-l-2 border-[var(--border)] pl-4 ml-1.5">
                  {sub.events.map((ev) => (
                    <li key={ev.id} className="text-xs space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-code font-semibold text-[var(--fg)]">
                          {formatDate(ev.event_date)}
                        </span>
                        <span className="font-medium text-[var(--accent-text)]">
                          {ev.event_type}
                        </span>
                        <span className="text-[var(--fg-muted)]">
                          {ev.previous_status
                            ? `${t(ev.previous_status)} → ${t(ev.new_status)}`
                            : ev.new_status}
                        </span>
                      </div>
                      {ev.description && (
                        <p className="text-[var(--fg-muted)]">{ev.description}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Record Manuscript Submission"
        description="Creates an initial submission entry and appends the first event to submission history."
      >
        <form onSubmit={handleRecordSubmission} className="space-y-4">
          <Field id="sub-ms" label="Manuscript">
            <select
              id="sub-ms"
              required
              value={manuscriptId}
              onChange={(e) => {
                const nextId = e.target.value;
                setManuscriptId(nextId);
                const ms = manuscripts.find((m) => m.id === nextId);
                if (ms?.target_journal_id) setJournalId(ms.target_journal_id);
                if (ms?.target_journal_name && !customJournalName) {
                  setCustomJournalName(ms.target_journal_name);
                }
              }}
              className={inputClassName}
            >
              <option value="">Select manuscript...</option>
              {manuscripts.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </Field>

          {journals.length > 0 && (
            <Field id="sub-journal" label="Saved journal (optional)">
              <select
                id="sub-journal"
                value={journalId}
                onChange={(e) => {
                  setJournalId(e.target.value);
                  const found = journals.find((j) => j.id === e.target.value);
                  if (found) setCustomJournalName(found.journal_name);
                }}
                className={inputClassName}
              >
                <option value="">Type custom journal name below...</option>
                {journals.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.journal_name} ({j.publisher})
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field
            id="sub-journal-custom"
            label="Target journal name"
            hint="Enter any journal or conference name directly, even if not yet in your Journal Directory."
          >
            <input
              id="sub-journal-custom"
              type="text"
              required={!journalId}
              value={customJournalName}
              onChange={(e) => {
                setCustomJournalName(e.target.value);
                if (journalId) setJournalId("");
              }}
              placeholder="e.g. IEEE Access, Empirical Software Engineering, Computers & Security"
              className={inputClassName}
            />
          </Field>

          {subError && (
            <p role="alert" className="text-xs text-[var(--danger-fg)]">
              {subError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="sub-date" label="Submission date">
              <input
                id="sub-date"
                type="date"
                required
                value={subDate}
                onChange={(e) => setSubDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field id="sub-extid" label="Journal Manuscript ID (optional)">
              <input
                id="sub-extid"
                type="text"
                value={extId}
                onChange={(e) => setExtId(e.target.value)}
                placeholder="e.g. IOTJ-2027-0192"
                className={inputClassName}
              />
            </Field>
          </div>

          <Field id="sub-notes" label="Notes">
            <textarea
              id="sub-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClassName}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setNewOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Recording..." : "Confirm submission"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(eventSub)}
        onClose={() => setEventSub(null)}
        title="Log Submission Event"
        description="Appends a new status event while preserving all previous submission dates."
      >
        <form onSubmit={handleAppendEvent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ev-status" label="New status">
              <select
                id="ev-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ManuscriptStatus)}
                className={inputClassName}
              >
                {MANUSCRIPT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="ev-date" label="Event date">
              <input
                id="ev-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ev-type" label="Event type">
              <input
                id="ev-type"
                type="text"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                placeholder="e.g. Peer Review Decision"
                className={inputClassName}
              />
            </Field>
            <Field id="ev-rev-due" label="Revision deadline (if applicable)">
              <input
                id="ev-rev-due"
                type="date"
                value={revDeadline}
                onChange={(e) => setRevDeadline(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>

          <Field id="ev-desc" label="Description">
            <textarea
              id="ev-desc"
              rows={2}
              value={eventDesc}
              onChange={(e) => setEventDesc(e.target.value)}
              placeholder="Summarize decision letter or action taken..."
              className={inputClassName}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setEventSub(null)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Saving..." : "Append event"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
