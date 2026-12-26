"use client";

import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/components/providers";
import {
  Field,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
} from "@/components/ui/primitives";
import type { MatchingWeights } from "@/lib/types";

interface SettingsPayload {
  demoActive: boolean;
  matchingWeights: MatchingWeights;
  blobConfigured?: boolean;
  aiGatewayConfigured?: boolean;
  openAiConfigured: boolean;
  supabaseConfigured: boolean;
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();

  const { data, isLoading, isError, refetch } = useQuery<SettingsPayload>({
    queryKey: ["settings-summary"],
    queryFn: () => fetch("/api/settings").then((r) => r.json()),
  });

  const [draftWeights, setDraftWeights] = useState<MatchingWeights | null>(null);
  const weights = draftWeights ??
    data?.matchingWeights ?? {
      scope: 35,
      methodology: 20,
      articleType: 15,
      audience: 15,
      requirements: 15,
    };
  const setWeights = (next: MatchingWeights) => setDraftWeights(next);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const weightSum =
    weights.scope +
    weights.methodology +
    weights.articleType +
    weights.audience +
    weights.requirements;

  async function saveWeights(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);
    if (weightSum !== 100) {
      setErrorMsg(`Matching weights must total 100% (currently ${weightSum}%).`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_weights", weights }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save weights");
      setMessage("Journal matching weights saved.");
      queryClient.invalidateQueries({ queryKey: ["settings-summary"] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoAction(action: "clear_demo" | "reload_demo") {
    setBusy(true);
    setMessage(null);
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      setMessage(
        action === "clear_demo"
          ? "Sample records removed. Workspace now holds only your own entries."
          : "Sample workspace records restored."
      );
      await queryClient.invalidateQueries();
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <StateBlock state="loading" title="Loading settings" description="Reading workspace configuration." />
    );
  }
  if (isError || !data) {
    return (
      <StateBlock state="error" title="Settings unavailable" description="Could not read configuration." onRetry={() => refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Configure appearance, journal matching weights, sample workspace data, and data portability.
        </p>
      </div>

      {message && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {message}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">Appearance</h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Both themes meet WCAG AA contrast minimums across text, borders, and controls.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
              className={`flex-1 min-h-[44px] rounded-md border px-4 text-sm font-medium ${
                theme === "light"
                  ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
              }`}
            >
              Light Mode
            </button>
            <button
              type="button"
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
              className={`flex-1 min-h-[44px] rounded-md border px-4 text-sm font-medium ${
                theme === "dark"
                  ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
              }`}
            >
              Dark Mode
            </button>
          </div>
          <h3 className="pt-1 text-sm font-semibold text-[var(--fg)]">Language</h3>
          <p className="text-xs text-[var(--fg-muted)]">
            Menu, buttons, and statuses follow this choice. Your research data stays as written.
          </p>
          <LanguageSwitch />
        </Panel>

        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Integrations & Runtime Status
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--fg-muted)]">Storage Backend</span>
              <StatusBadge
                label={
                  data.blobConfigured
                    ? "Vercel Blob Cloud (Private sin1)"
                    : data.supabaseConfigured
                    ? "Supabase PostgreSQL"
                    : "Local SQLite (node:sqlite)"
                }
                tone={data.blobConfigured ? "success" : "accent"}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--fg-muted)]">AI Reasoning Layer</span>
              <StatusBadge
                label={
                  data.aiGatewayConfigured
                    ? "Vercel AI Gateway Connected"
                    : data.openAiConfigured
                    ? "OpenAI API Connected"
                    : "Local Grounded Engine"
                }
                tone={data.openAiConfigured ? "success" : "neutral"}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--fg-muted)]">External Metadata APIs</span>
              <StatusBadge label="OpenAlex + Crossref + arXiv + DataCite" tone="success" />
            </div>
          </div>
        </Panel>

        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Journal Matching Score Weights (Total: {weightSum}%)
          </h2>
          <form onSubmit={saveWeights} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Field id="w-scope" label="Scope (%)">
                <input
                  id="w-scope"
                  type="number"
                  min={0}
                  max={100}
                  value={weights.scope}
                  onChange={(e) => setWeights({ ...weights, scope: Number(e.target.value) })}
                  className={inputClassName}
                />
              </Field>
              <Field id="w-method" label="Methodology (%)">
                <input
                  id="w-method"
                  type="number"
                  min={0}
                  max={100}
                  value={weights.methodology}
                  onChange={(e) => setWeights({ ...weights, methodology: Number(e.target.value) })}
                  className={inputClassName}
                />
              </Field>
              <Field id="w-type" label="Article type (%)">
                <input
                  id="w-type"
                  type="number"
                  min={0}
                  max={100}
                  value={weights.articleType}
                  onChange={(e) => setWeights({ ...weights, articleType: Number(e.target.value) })}
                  className={inputClassName}
                />
              </Field>
              <Field id="w-aud" label="Audience (%)">
                <input
                  id="w-aud"
                  type="number"
                  min={0}
                  max={100}
                  value={weights.audience}
                  onChange={(e) => setWeights({ ...weights, audience: Number(e.target.value) })}
                  className={inputClassName}
                />
              </Field>
              <Field id="w-req" label="Requirements (%)">
                <input
                  id="w-req"
                  type="number"
                  min={0}
                  max={100}
                  value={weights.requirements}
                  onChange={(e) => setWeights({ ...weights, requirements: Number(e.target.value) })}
                  className={inputClassName}
                />
              </Field>
            </div>
            <PrimaryButton type="submit" disabled={busy}>
              Save matching weights
            </PrimaryButton>
          </form>
        </Panel>

        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Sample Workspace & Data Export
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Sample records are clearly tagged so they cannot be confused with real publications. Clear them at any time to start with an empty workspace, or export all data as JSON.
          </p>
          <div className="flex flex-wrap gap-2">
            {data.demoActive ? (
              <SecondaryButton
                type="button"
                disabled={busy}
                onClick={() => handleDemoAction("clear_demo")}
              >
                Clear sample workspace
              </SecondaryButton>
            ) : (
              <SecondaryButton
                type="button"
                disabled={busy}
                onClick={() => handleDemoAction("reload_demo")}
              >
                Restore sample workspace
              </SecondaryButton>
            )}
            <a
              href="/api/settings?export=json"
              download="researchos-export.json"
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Export Workspace JSON
            </a>
          </div>
        </Panel>
      </div>
    </div>
  );
}
