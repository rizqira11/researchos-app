"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
} from "@/components/ui/primitives";

interface Collaborator {
  id: string;
  full_name: string;
  institution: string;
  country: string;
  orcid_id: string | null;
  openalex_id: string | null;
  interests: string[];
  relationship: string;
  notes: string;
  source_url: string | null;
}

interface CandidateAuthor {
  openalex_id: string;
  full_name: string;
  orcid_id: string | null;
  institution: string;
  country: string;
  works_count: number;
  cited_by_count: number;
  interests: string[];
  source_url: string;
}

export default function CollaboratorsPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<CandidateAuthor[]>([]);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{
    collaborators: Collaborator[];
  }>({
    queryKey: ["collaborators"],
    queryFn: () => fetch("/api/collaborators").then((r) => r.json()),
  });

  const collaborators = data?.collaborators || [];

  async function discoverResearchers(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/collaborators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover", query: query.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Discovery failed");
      setCandidates(json.candidates || []);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveCandidate(c: CandidateAuthor) {
    await fetch("/api/collaborators", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: c.full_name,
        institution: c.institution,
        country: c.country,
        orcid_id: c.orcid_id,
        openalex_id: c.openalex_id,
        interests: c.interests,
        relationship: "Potential Collaborator",
        source_url: c.source_url,
      }),
    });
    setNotice(`Added ${c.full_name} to your collaboration network.`);
    queryClient.invalidateQueries({ queryKey: ["collaborators"] });
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Collaboration Intelligence
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Discover verified public researchers via OpenAlex, map institutional and international co-authors, and track joint research opportunities.
        </p>
      </div>

      <Panel className="p-5 space-y-4">
        <h2 className="text-base font-semibold text-[var(--fg)]">
          Verified Public Researcher Discovery (OpenAlex)
        </h2>
        <form onSubmit={discoverResearchers} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="collab-q" className="sr-only">
            Search researchers by name or affiliation
          </label>
          <input
            id="collab-q"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search researcher name or keyword..."
            className={inputClassName}
          />
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Searching..." : "Discover researchers"}
          </PrimaryButton>
        </form>

        {errMsg && (
          <p role="alert" className="text-xs text-[var(--danger-fg)]">
            {errMsg}
          </p>
        )}
        {notice && (
          <p role="status" className="text-xs text-[var(--success-fg)]">
            {notice}
          </p>
        )}

        {candidates.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {candidates.map((c) => (
              <div
                key={c.openalex_id}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <a
                      href={c.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold text-[var(--fg)] hover:underline"
                    >
                      {c.full_name}
                    </a>
                    <p className="text-[var(--fg-muted)]">
                      {c.institution} {c.country ? `(${c.country})` : ""}
                    </p>
                  </div>
                  <SecondaryButton
                    type="button"
                    onClick={() => saveCandidate(c)}
                    className="text-xs"
                  >
                    Save
                  </SecondaryButton>
                </div>
                <p className="font-mono-code text-[11px] text-[var(--fg-muted)]">
                  Works: {c.works_count} · Citations: {c.cited_by_count}
                  {c.orcid_id ? ` · ORCID: ${c.orcid_id}` : ""}
                </p>
                {c.interests.length > 0 && (
                  <p className="text-[11px] text-[var(--fg-muted)]">
                    Topics: {c.interests.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--fg)]">
          Saved Collaboration Network ({collaborators.length})
        </h2>
        {isLoading ? (
          <StateBlock state="loading" title="Loading collaborators" description="Fetching saved network." />
        ) : isError ? (
          <StateBlock state="error" title="Could not load collaborators" description="Retry loading." onRetry={() => refetch()} />
        ) : collaborators.length === 0 ? (
          <StateBlock
            state="empty"
            title="No collaborators saved yet"
            description="Search OpenAlex above to add verified co-authors or potential international collaborators."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collaborators.map((col) => (
              <Panel key={col.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--fg)]">{col.full_name}</h3>
                    <p className="text-xs text-[var(--fg-muted)]">
                      {col.institution} {col.country ? `(${col.country})` : ""}
                    </p>
                  </div>
                  <StatusBadge label={col.relationship} tone="accent" />
                </div>
                {col.interests.length > 0 && (
                  <p className="text-xs text-[var(--fg-muted)]">
                    Interests: {col.interests.join(", ")}
                  </p>
                )}
                {col.source_url && (
                  <a
                    href={col.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Verify public profile
                  </a>
                )}
              </Panel>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
