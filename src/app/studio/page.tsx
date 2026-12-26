"use client";

import { t } from "@/lib/i18n";
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Field,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
} from "@/components/ui/primitives";
import type { Manuscript } from "@/lib/types";

const STUDIO_SECTIONS = [
  { id: "abstract", label: "Abstract Builder & Check" },
  { id: "introduction", label: "Introduction Evaluator" },
  { id: "literature", label: "Literature Synthesis" },
  { id: "methodology", label: "Methodology Checker" },
  { id: "reviewer_response", label: "Reviewer Response" },
  { id: "consistency", label: "Template & Citation Check" },
] as const;

type StudioSection = (typeof STUDIO_SECTIONS)[number]["id"];

export default function ManuscriptStudioPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState("");
  const [section, setSection] = useState<StudioSection>("abstract");
  const [draftText, setDraftText] = useState("");
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{
    manuscripts: Manuscript[];
  }>({
    queryKey: ["manuscripts"],
    queryFn: () => fetch("/api/manuscripts").then((r) => r.json()),
  });

  const manuscripts = data?.manuscripts || [];
  const activeMs =
    manuscripts.find((m) => m.id === selectedId) || manuscripts[0] || null;

  function loadSectionText(ms: Manuscript | null, sec: StudioSection) {
    if (!ms) return;
    if (sec === "abstract") setDraftText(ms.abstract || "");
    else if (sec === "reviewer_response") setDraftText(ms.response_to_reviewer || "");
    else setDraftText("");
    setAiFeedback(null);
    setSavedMsg(null);
  }

  async function evaluateSection() {
    if (!activeMs) return;
    setBusy(true);
    setAiFeedback(null);
    try {
      const promptMap: Record<StudioSection, string> = {
        abstract: `Evaluate this abstract for clarity, structure (problem, method, quantitative findings, conclusion), and word count: ${draftText || activeMs.abstract}`,
        introduction: `Evaluate this introduction draft for research gap alignment and problem framing without inventing references: ${draftText}`,
        literature: `Check whether this literature synthesis clearly distinguishes verified findings from open gaps: ${draftText}`,
        methodology: `Audit this methodology section for reproducibility, dataset clarity, and evaluation metrics: ${draftText}`,
        reviewer_response: `Review this response-to-reviewer draft for polite academic tone and point-by-point completeness: ${draftText || activeMs.response_to_reviewer}`,
        consistency: `Check template alignment, abstract length, keywords, and citation consistency for manuscript "${activeMs.title}" targeting ${activeMs.target_journal_name || "target journal"}.`,
      };

      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: section === "consistency" ? "manuscript_reviewer" : "writing_assistant",
          manuscriptId: activeMs.id,
          prompt: promptMap[section],
        }),
      });
      const json = await res.json();
      setAiFeedback(json.answer || json.error);
    } finally {
      setBusy(false);
    }
  }

  async function saveBackToManuscript() {
    if (!activeMs) return;
    const payload: Record<string, unknown> = {};
    if (section === "abstract") payload.abstract = draftText;
    else if (section === "reviewer_response") payload.response_to_reviewer = draftText;
    else return;

    await fetch(`/api/manuscripts/${activeMs.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSavedMsg("Saved directly to manuscript record.");
    queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
  }

  if (isLoading) {
    return (
      <StateBlock state="loading" title="Loading Manuscript Studio" description="Fetching manuscripts." />
    );
  }
  if (isError) {
    return (
      <StateBlock state="error" title="Studio unavailable" description="Could not load manuscripts." onRetry={() => refetch()} />
    );
  }
  if (!activeMs) {
    return (
      <StateBlock
        state="empty"
        title="No manuscripts available"
        description="Create a manuscript under Publications first to edit and evaluate sections here."
      />
    );
  }

  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          AI Manuscript Studio
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Section-by-section drafting and editorial evaluation workspace with strict anti-fabrication rules.
        </p>
      </div>

      <Panel className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
          <Field id="studio-ms" label="Active manuscript">
            <select
              id="studio-ms"
              value={activeMs.id}
              onChange={(e) => {
                setSelectedId(e.target.value);
                const next = manuscripts.find((m) => m.id === e.target.value) || null;
                loadSectionText(next, section);
              }}
              className={inputClassName}
            >
              {manuscripts.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.manuscript_status})
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] pb-2">
            <span>Target: {activeMs.target_journal_name || "Unassigned"}</span>
            <StatusBadge label={`v${activeMs.version} · ${t(activeMs.manuscript_status)}`} tone="accent" />
          </div>
        </div>
      </Panel>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Manuscript studio sections">
        {STUDIO_SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => {
              setSection(s.id);
              loadSectionText(activeMs, s.id);
            }}
            className={`min-h-[44px] sm:min-h-[36px] rounded-md px-3 text-xs font-medium ${
              section === s.id
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              {STUDIO_SECTIONS.find((s) => s.id === section)?.label}
            </h2>
            <span className="font-mono-code text-xs text-[var(--fg-muted)]">
              {wordCount} words
            </span>
          </div>

          <Field id="studio-editor" label="Section draft">
            <textarea
              id="studio-editor"
              rows={10}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Write or paste your manuscript section text here..."
              className={inputClassName}
            />
          </Field>

          {savedMsg && (
            <p role="status" className="text-xs text-[var(--success-fg)]">
              {savedMsg}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="button" onClick={evaluateSection} disabled={busy}>
              {busy ? "Evaluating..." : "Evaluate section"}
            </PrimaryButton>
            {(section === "abstract" || section === "reviewer_response") && (
              <SecondaryButton type="button" onClick={saveBackToManuscript}>
                Save to manuscript
              </SecondaryButton>
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-5 p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Editorial & Integrity Feedback
          </h2>
          {aiFeedback ? (
            <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-4 text-sm whitespace-pre-wrap text-[var(--fg)]">
              {aiFeedback}
            </div>
          ) : (
            <StateBlock
              state="empty"
              title="No evaluation run yet"
              description="Click Evaluate section to inspect structure, clarity, checklist gaps, and consistency without fabricated citations."
            />
          )}
        </Panel>
      </div>
    </div>
  );
}
