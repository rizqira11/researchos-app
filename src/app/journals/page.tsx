"use client";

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
import type {
  Journal,
  JournalMatchResult,
  Manuscript,
  MatchingWeights,
} from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

interface LookupCandidate {
  external_id: string;
  source_badge: "Scopus API" | "OpenAlex" | "OpenAlex (ID)" | "DOAJ";
  journal_name: string;
  publisher: string;
  issn: string | null;
  eissn: string | null;
  website: string | null;
  scope: string;
  indexing_sources: string[];
  access_model: "Open Access" | "Hybrid" | "Subscription";
  apc: number | null;
  apc_currency: string;
  citation_metric: string | null;
  verification_status: string;
  verification_source: string;
  last_verified_at: string;
}

const RANK_OPTIONS = [
  "Q1",
  "Q2",
  "Q3",
  "Q4",
  "SINTA 1",
  "SINTA 2",
  "SINTA 3",
  "SINTA 4",
  "SINTA 5",
  "SINTA 6",
  "Unranked",
];

type LookupSource = "all" | "scopus" | "openalex" | "indonesia" | "doaj";

export default function JournalFinderPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [quartileFilter, setQuartileFilter] = useState("All");
  const [accessFilter, setAccessFilter] = useState("All");
  const [shortlistOnly, setShortlistOnly] = useState(false);

  // Recommender form state
  const [selectedMsId, setSelectedMsId] = useState("");
  const [recTitle, setRecTitle] = useState("");
  const [recAbstract, setRecAbstract] = useState("");
  const [recKeywords, setRecKeywords] = useState("");
  const [recMethod, setRecMethod] = useState("Experimental, Signal Processing");
  const [recArticleType, setRecArticleType] = useState("Original Research");
  const [recQuartile, setRecQuartile] = useState("Any");
  const [recApc, setRecApc] = useState<"any" | "no-apc" | "under-2000" | "under-3500">("any");
  const [matchResults, setMatchResults] = useState<JournalMatchResult[] | null>(null);
  const [matchBusy, setMatchBusy] = useState(false);

  // Multi-source live lookup
  const [lookupSource, setLookupSource] = useState<LookupSource>("all");
  const [oaQuery, setOaQuery] = useState("");
  const [oaResults, setOaResults] = useState<LookupCandidate[]>([]);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [oaBusy, setOaBusy] = useState(false);
  const [oaError, setOaError] = useState<string | null>(null);

  // Manual journal add modal
  const [addOpen, setAddOpen] = useState(false);
  const [newJournalName, setNewJournalName] = useState("");
  const [newPublisher, setNewPublisher] = useState("");
  const [newIssn, setNewIssn] = useState("");
  const [newScope, setNewScope] = useState("");
  const [newQuartile, setNewQuartile] = useState("Unranked");
  const [newAccess, setNewAccess] = useState<"Open Access" | "Subscription" | "Hybrid">("Hybrid");
  const [newApc, setNewApc] = useState("");
  const [addBusy, setAddBusy] = useState(false);

  // Bulk CSV import modal
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{ journals: Journal[] }>({
    queryKey: ["journals"],
    queryFn: () => fetch("/api/journals").then((r) => r.json()),
  });

  const { data: msData } = useQuery<{ manuscripts: Manuscript[] }>({
    queryKey: ["manuscripts"],
    queryFn: () => fetch("/api/manuscripts").then((r) => r.json()),
  });

  const { data: settingsData } = useQuery<{ matchingWeights: MatchingWeights }>({
    queryKey: ["settings-summary"],
    queryFn: () => fetch("/api/settings").then((r) => r.json()),
  });

  const journals = useMemo(() => data?.journals || [], [data?.journals]);
  const manuscripts = msData?.manuscripts || [];
  const weights = settingsData?.matchingWeights;

  const filteredJournals = useMemo(() => {
    return journals.filter((j) => {
      if (shortlistOnly && !j.is_shortlisted) return false;
      if (quartileFilter !== "All" && j.quartile !== quartileFilter) return false;
      if (accessFilter !== "All" && j.access_model !== accessFilter) return false;
      const q = search.toLowerCase();
      if (
        q &&
        !j.journal_name.toLowerCase().includes(q) &&
        !j.publisher.toLowerCase().includes(q) &&
        !j.scope.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [journals, shortlistOnly, quartileFilter, accessFilter, search]);

  function loadManuscriptIntoMatcher(id: string) {
    setSelectedMsId(id);
    const ms = manuscripts.find((m) => m.id === id);
    if (!ms) return;
    setRecTitle(ms.title);
    setRecAbstract(ms.abstract);
    setRecKeywords(ms.keywords.join(", "));
    setRecArticleType(ms.manuscript_type || "Original Research");
  }

  async function runMatcher(e: React.FormEvent) {
    e.preventDefault();
    setMatchBusy(true);
    try {
      const res = await fetch("/api/journals/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: recTitle,
          abstract: recAbstract,
          keywords: parseCsvList(recKeywords),
          methodology: recMethod,
          articleType: recArticleType,
          desiredQuartile: recQuartile,
          apcPreference: recApc,
        }),
      });
      const json = await res.json();
      setMatchResults(json.results || []);
    } finally {
      setMatchBusy(false);
    }
  }

  async function runMultiSourceLookup(e: React.FormEvent) {
    e.preventDefault();
    if (oaQuery.trim().length < 2) return;
    setOaBusy(true);
    setOaError(null);
    try {
      const res = await fetch("/api/journals/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: oaQuery.trim(), source: lookupSource }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lookup failed");
      setOaResults(json.results || []);
      if (!json.results?.length) {
        setOaError("No journals returned for this query and source. Try broader keywords or switch to All Sources.");
      }
    } catch (err) {
      setOaError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setOaBusy(false);
    }
  }

  async function saveCandidateJournal(cand: LookupCandidate) {
    await fetch("/api/journals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        journal_name: cand.journal_name,
        publisher: cand.publisher,
        issn: cand.issn,
        eissn: cand.eissn,
        website: cand.website,
        scope: cand.scope,
        indexing_sources: cand.indexing_sources,
        access_model: cand.access_model,
        apc: cand.apc,
        apc_currency: cand.apc_currency,
        citation_metric: cand.citation_metric,
        verification_status:
          cand.verification_status === "Verified" ? "Verified" : "Partially Verified",
        verification_source: cand.verification_source,
      }),
    });
    setSavedIds((prev) => ({ ...prev, [cand.external_id]: true }));
    await queryClient.invalidateQueries({ queryKey: ["journals"] });
  }

  async function toggleFlag(j: Journal, field: "is_shortlisted" | "is_watchlisted") {
    await fetch(`/api/journals/${j.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !j[field] }),
    });
    queryClient.invalidateQueries({ queryKey: ["journals"] });
  }

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newJournalName.trim()) return;
    setAddBusy(true);
    try {
      const indexing = newQuartile.startsWith("SINTA")
        ? ["SINTA"]
        : newQuartile.startsWith("Q")
        ? ["Scopus"]
        : [];
      await fetch("/api/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          journal_name: newJournalName.trim(),
          publisher: newPublisher.trim(),
          issn: newIssn.trim() || null,
          scope: newScope.trim(),
          indexing_sources: indexing,
          quartile: newQuartile,
          access_model: newAccess,
          apc: newApc ? Number(newApc) : null,
          verification_status: "Partially Verified",
          verification_source: "Manual user entry",
        }),
      });
      setNewJournalName("");
      setNewPublisher("");
      setNewIssn("");
      setNewScope("");
      setAddOpen(false);
      queryClient.invalidateQueries({ queryKey: ["journals"] });
    } finally {
      setAddBusy(false);
    }
  }

  async function handleBulkCsv(e: React.FormEvent) {
    e.preventDefault();
    if (!csvText.trim()) return;
    setAddBusy(true);
    setCsvNotice(null);
    try {
      const res = await fetch("/api/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulkCsv: csvText }),
      });
      const json = await res.json();
      if (res.ok) {
        setCsvNotice(`Imported ${json.imported} journal(s) into your directory.`);
        setCsvText("");
        setCsvOpen(false);
        await queryClient.invalidateQueries({ queryKey: ["journals"] });
      }
    } finally {
      setAddBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Journal & Publisher Intelligence
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Search live across Scopus Serial Title API, OpenAlex (Global & Indonesia), and DOAJ, or bulk-import SINTA 1 to 6 lists so every venue is ready in your dropdowns.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/journals/compare"
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
          >
            Compare Shortlist
          </Link>
          <SecondaryButton type="button" onClick={() => setCsvOpen(true)}>
            Bulk Import CSV
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => setAddOpen(true)}>
            <PlusIcon />
            <span>Add journal</span>
          </PrimaryButton>
        </div>
      </div>

      {csvNotice && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {csvNotice}
        </div>
      )}

      {/* Multi-Source Live Journal Discovery + Editorial Matching Engine */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Live Multi-Source Discovery Panel */}
        <Panel className="xl:col-span-6 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Live Multi-Source Journal Search
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Query Scopus Serial Title API (CiteScore/SJR), OpenAlex Global, Indonesian Journals (SINTA candidates), and DOAJ Open Access live, then save with one click.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Journal lookup source">
            {(
              [
                { id: "all", label: "All Sources" },
                { id: "scopus", label: "Scopus API" },
                { id: "indonesia", label: "Indonesia (ID)" },
                { id: "openalex", label: "OpenAlex Global" },
                { id: "doaj", label: "DOAJ Open Access" },
              ] as const
            ).map((src) => (
              <button
                key={src.id}
                type="button"
                role="radio"
                aria-checked={lookupSource === src.id}
                onClick={() => setLookupSource(src.id)}
                className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium ${
                  lookupSource === src.id
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
                }`}
              >
                {src.label}
              </button>
            ))}
          </div>

          <form onSubmit={runMultiSourceLookup} className="flex gap-2">
            <label htmlFor="oa-search" className="sr-only">
              Journal name, topic, or ISSN
            </label>
            <input
              id="oa-search"
              type="text"
              value={oaQuery}
              onChange={(e) => setOaQuery(e.target.value)}
              placeholder={
                lookupSource === "indonesia"
                  ? "e.g. Jurnal Informatika, Telkomnika, IJAI..."
                  : "e.g. IEEE Access, Computers & Security, 1746-8094"
              }
              className={inputClassName}
            />
            <PrimaryButton type="submit" disabled={oaBusy}>
              {oaBusy ? "Searching..." : "Search live"}
            </PrimaryButton>
          </form>

          {oaError && (
            <p role="alert" className="text-xs text-[var(--danger-fg)]">
              {oaError}
            </p>
          )}

          {oaResults.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">
              Search any journal title or topic above to fetch live verified metadata from Scopus, OpenAlex, Indonesia (ID), or DOAJ and save it to your directory.
            </p>
          ) : (
            <ul className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {oaResults.map((cand) => {
                const isSaved = Boolean(savedIds[cand.external_id]);
                return (
                  <li
                    key={cand.external_id}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--fg)]">{cand.journal_name}</p>
                        <p className="text-[var(--fg-muted)]">
                          {cand.publisher} · ISSN: {cand.issn || "Unlisted"}
                        </p>
                      </div>
                      <StatusBadge
                        label={cand.source_badge}
                        tone={cand.source_badge === "Scopus API" ? "success" : "accent"}
                      />
                    </div>
                    <p className="text-[var(--fg-muted)]">{cand.scope}</p>
                    <p className="text-[var(--fg-muted)]">
                      Indexing: {cand.indexing_sources.join(", ")} · {cand.access_model}
                      {cand.apc !== null ? ` · APC ${cand.apc} ${cand.apc_currency}` : ""}
                    </p>
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-code text-[var(--fg-muted)]">
                        {cand.citation_metric || "Verified registry entry"}
                      </span>
                      <SecondaryButton
                        type="button"
                        disabled={isSaved}
                        onClick={() => saveCandidateJournal(cand)}
                        className="text-xs"
                      >
                        {isSaved ? "Saved" : "Save to directory"}
                      </SecondaryButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {/* Editorial Matching Engine */}
        <Panel className="xl:col-span-6 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Editorial Fit Matcher (Against Your Directory)
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Weights: Scope {weights?.scope ?? 35}% · Method {weights?.methodology ?? 20}% · Type {weights?.articleType ?? 15}% · Audience {weights?.audience ?? 15}% · Req {weights?.requirements ?? 15}% ({" "}
              <Link href="/settings" className="text-[var(--accent-text)] hover:underline">
                configure
              </Link>
              )
            </p>
          </div>

          <form onSubmit={runMatcher} className="space-y-3">
            <Field id="match-ms-autofill" label="Autofill from existing manuscript (optional)">
              <select
                id="match-ms-autofill"
                value={selectedMsId}
                onChange={(e) => loadManuscriptIntoMatcher(e.target.value)}
                className={inputClassName}
              >
                <option value="">Enter manuscript details manually...</option>
                {manuscripts.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="rec-title" label="Manuscript title">
                <input
                  id="rec-title"
                  type="text"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="Enter working title..."
                  className={inputClassName}
                />
              </Field>
              <Field id="rec-kw" label="Keywords (comma-separated)">
                <input
                  id="rec-kw"
                  type="text"
                  value={recKeywords}
                  onChange={(e) => setRecKeywords(e.target.value)}
                  placeholder="TinyML, Wearable PPG, Quantization"
                  className={inputClassName}
                />
              </Field>
            </div>

            <Field id="rec-abs" label="Abstract">
              <textarea
                id="rec-abs"
                rows={2}
                value={recAbstract}
                onChange={(e) => setRecAbstract(e.target.value)}
                placeholder="Paste abstract to evaluate scope overlap..."
                className={inputClassName}
              />
            </Field>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Field id="rec-method" label="Methodology">
                <input
                  id="rec-method"
                  type="text"
                  value={recMethod}
                  onChange={(e) => setRecMethod(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field id="rec-type" label="Article type">
                <select
                  id="rec-type"
                  value={recArticleType}
                  onChange={(e) => setRecArticleType(e.target.value)}
                  className={inputClassName}
                >
                  <option value="Original Research">Original Research</option>
                  <option value="Review Article">Review Article</option>
                  <option value="Short Communication">Short Communication</option>
                  <option value="Survey">Survey</option>
                </select>
              </Field>
              <Field id="rec-quartile" label="Target rank">
                <select
                  id="rec-quartile"
                  value={recQuartile}
                  onChange={(e) => setRecQuartile(e.target.value)}
                  className={inputClassName}
                >
                  <option value="Any">Any</option>
                  {RANK_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="rec-apc" label="APC">
                <select
                  id="rec-apc"
                  value={recApc}
                  onChange={(e) => setRecApc(e.target.value as typeof recApc)}
                  className={inputClassName}
                >
                  <option value="any">Any APC</option>
                  <option value="no-apc">Zero APC</option>
                  <option value="under-2000">Under $2,000</option>
                  <option value="under-3500">Under $3,500</option>
                </select>
              </Field>
            </div>

            <PrimaryButton type="submit" disabled={matchBusy}>
              {matchBusy ? "Scoring journals..." : "Evaluate editorial fit"}
            </PrimaryButton>
          </form>

          {matchResults && (
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4 max-h-72 overflow-y-auto">
              {matchResults.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)]">
                  Save journals from Live Search on the left first to rank them against your manuscript.
                </p>
              ) : (
                matchResults.map((res) => (
                  <div
                    key={res.journal.id}
                    className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--fg)]">
                        {res.journal.journal_name} ({res.journal.quartile})
                      </span>
                      <span className="font-mono-code font-bold text-[var(--accent-text)]">
                        {res.total_score}/100
                      </span>
                    </div>
                    <p className="text-[var(--fg-muted)]">{res.fits[0] || res.mismatches[0]}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </Panel>
      </div>

      {/* Saved Directory Filter & Cards */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Field id="j-search" label={`Saved Directory (${journals.length})`}>
            <input
              id="j-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter saved journals..."
              className={inputClassName}
            />
          </Field>
          <Field id="j-quartile" label="Rank / Quartile / SINTA">
            <select
              id="j-quartile"
              value={quartileFilter}
              onChange={(e) => setQuartileFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="All">All ranks</option>
              {RANK_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field id="j-access" label="Access model">
            <select
              id="j-access"
              value={accessFilter}
              onChange={(e) => setAccessFilter(e.target.value)}
              className={inputClassName}
            >
              <option value="All">All models</option>
              <option value="Open Access">Open Access</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Subscription">Subscription</option>
            </select>
          </Field>
          <label className="flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              checked={shortlistOnly}
              onChange={(e) => setShortlistOnly(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Shortlisted only</span>
          </label>
        </div>
      </Panel>

      {isLoading ? (
        <StateBlock state="loading" title="Loading journals" description="Fetching journal directory." />
      ) : isError ? (
        <StateBlock state="error" title="Could not load journals" description="Retry loading journals." onRetry={() => refetch()} />
      ) : filteredJournals.length === 0 ? (
        <StateBlock
          state="empty"
          title="No journals saved in your directory yet"
          description="Use Live Multi-Source Journal Search above (Scopus API, Indonesia, OpenAlex, DOAJ) or Bulk Import CSV to populate your selectable journal list."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredJournals.map((j) => (
            <Panel key={j.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-[var(--fg)]">
                      {j.journal_name}
                    </h3>
                    {j.is_demo && <DemoBadge />}
                  </div>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {j.publisher} · ISSN: <span className="font-mono-code">{j.issn || "Unlisted"}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge
                    label={j.predatory_flag ? "Predatory Warning" : j.verification_status}
                    tone={j.predatory_flag ? "danger" : statusTone(j.verification_status)}
                  />
                  <span className="font-mono-code text-xs text-[var(--fg-muted)]">
                    {j.quartile}{j.quartile_year ? ` (${j.quartile_year})` : ""}
                  </span>
                </div>
              </div>

              {j.predatory_flag && (
                <div className="rounded border border-[var(--danger-fg)] bg-[var(--danger-bg)] p-2.5 text-xs text-[var(--danger-fg)]">
                  {j.predatory_reason}
                </div>
              )}

              <p className="text-xs text-[var(--fg-muted)]">{j.scope}</p>

              <div className="grid grid-cols-2 gap-2 text-xs text-[var(--fg-muted)] border-t border-[var(--border-subtle)] pt-3">
                <span>Model: {j.access_model}</span>
                <span>APC: {j.apc !== null ? `${j.apc} ${j.apc_currency}` : "Unspecified"}</span>
                <span>Indexing: {j.indexing_sources.join(", ") || "Unverified"}</span>
                <span>Metrics: {j.citation_metric || "Verify via source"}</span>
              </div>

              <p className="text-[11px] text-[var(--fg-muted)]">
                Source: {j.verification_source || "Unspecified"} · Verified: {formatDate(j.last_verified_at)}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <SecondaryButton
                  type="button"
                  onClick={() => toggleFlag(j, "is_shortlisted")}
                >
                  {j.is_shortlisted ? "Remove shortlist" : "Shortlist"}
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  onClick={() => toggleFlag(j, "is_watchlisted")}
                >
                  {j.is_watchlisted ? "Unwatch" : "Watchlist"}
                </SecondaryButton>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Journal Record">
        <form onSubmit={handleManualAdd} className="space-y-4">
          <Field id="add-j-name" label="Journal name">
            <input id="add-j-name" type="text" required value={newJournalName} onChange={(e) => setNewJournalName(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="add-j-pub" label="Publisher / University">
              <input id="add-j-pub" type="text" value={newPublisher} onChange={(e) => setNewPublisher(e.target.value)} className={inputClassName} />
            </Field>
            <Field id="add-j-issn" label="ISSN">
              <input id="add-j-issn" type="text" value={newIssn} onChange={(e) => setNewIssn(e.target.value)} placeholder="xxxx-xxxx" className={inputClassName} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="add-j-q" label="Quartile / SINTA Rank">
              <select id="add-j-q" value={newQuartile} onChange={(e) => setNewQuartile(e.target.value)} className={inputClassName}>
                {RANK_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="add-j-acc" label="Access model">
              <select id="add-j-acc" value={newAccess} onChange={(e) => setNewAccess(e.target.value as typeof newAccess)} className={inputClassName}>
                <option value="Hybrid">Hybrid</option>
                <option value="Open Access">Open Access</option>
                <option value="Subscription">Subscription</option>
              </select>
            </Field>
            <Field id="add-j-apc" label="APC (USD)">
              <input id="add-j-apc" type="number" min={0} value={newApc} onChange={(e) => setNewApc(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field id="add-j-scope" label="Aims and scope">
            <textarea id="add-j-scope" rows={3} value={newScope} onChange={(e) => setNewScope(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setAddOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={addBusy}>{addBusy ? "Adding..." : "Save journal"}</PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Bulk Import SINTA / Scopus Journals (CSV)"
        description="Paste one journal per line: journal_name, publisher, issn, rank (Q1-Q4 or SINTA 1-6), access_model, apc"
      >
        <form onSubmit={handleBulkCsv} className="space-y-4">
          <Field id="csv-input" label="CSV rows">
            <textarea
              id="csv-input"
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"TELKOMNIKA, Universitas Ahmad Dahlan, 1693-6930, SINTA 1, Open Access, 400\nIEEE Access, IEEE, 2169-3536, Q1, Open Access, 1995"}
              className={inputClassName}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setCsvOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={addBusy}>
              {addBusy ? "Importing..." : "Import journals"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
