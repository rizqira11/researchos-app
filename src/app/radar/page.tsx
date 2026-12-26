"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Field,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
  inputClassName,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface RadarWork {
  id: string;
  title: string;
  year: number | null;
  citations: number;
  doi: string | null;
  venue: string;
  url: string;
  authors: string[];
  topics: string[];
}

interface RadarResult {
  query: string;
  fromYear: number;
  source: string;
  fetchedAt: string;
  works: RadarWork[];
  trendingTopics: Array<{ topic: string; count: number }>;
  digestSummary: string;
}

export default function LiteratureRadarPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("TinyML wearable PPG");
  const [fromYear, setFromYear] = useState(String(new Date().getFullYear() - 2));
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RadarResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function scanLiterature(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const res = await fetch("/api/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          fromYear: Number(fromYear) || 2024,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Literature scan failed");
      setResult(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveToReferences(w: RadarWork) {
    await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "reference",
        title: w.title,
        authors: w.authors.join(", "),
        year: w.year,
        venue: w.venue,
        doi: w.doi,
        tags: w.topics,
      }),
    });
    setSavedNotice(`Saved "${w.title}" to Reference Manager.`);
    queryClient.invalidateQueries({ queryKey: ["operations"] });
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          AI Literature Radar
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Monitor live indexed publications from OpenAlex Works API by keyword, track trending research topics, and compile a weekly literature digest. Looking for emerging cross-domain ideas from GitHub &amp; Hacker News?{" "}
          <a href="/trend-radar" className="underline hover:text-[var(--fg)]">
            Open Research Trend Radar →
          </a>
        </p>
      </div>

      <Panel className="p-5">
        <form onSubmit={scanLiterature} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-7">
            <Field id="radar-q" label="Research topic or keywords">
              <input
                id="radar-q"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Agentic AI prompt injection security"
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field id="radar-yr" label="From year">
              <input
                id="radar-yr"
                type="number"
                min={2010}
                max={2030}
                value={fromYear}
                onChange={(e) => setFromYear(e.target.value)}
                className={inputClassName}
              />
            </Field>
          </div>
          <div className="sm:col-span-3">
            <PrimaryButton type="submit" disabled={busy} className="w-full">
              {busy ? "Scanning OpenAlex..." : "Run literature radar"}
            </PrimaryButton>
          </div>
        </form>
      </Panel>

      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {savedNotice}
        </div>
      )}

      {!result ? (
        <StateBlock
          state="empty"
          title="Ready to scan recent literature"
          description="Enter your research keywords above and click Run literature radar to fetch verified papers, citation counts, and recurring topic clusters from OpenAlex."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <Panel className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base font-semibold text-[var(--fg)]">
                  Weekly Literature Digest
                </h2>
                <StatusBadge label={result.source} tone="accent" />
              </div>
              <p className="text-sm text-[var(--fg)]">{result.digestSummary}</p>
              <p className="text-[11px] text-[var(--fg-muted)]">
                Retrieved: {formatDate(result.fetchedAt)}
              </p>
            </Panel>

            {result.works.length === 0 ? (
              <StateBlock
                state="empty"
                title="No publications returned"
                description="Try broader keywords or an earlier start year."
              />
            ) : (
              <div className="space-y-3">
                {result.works.map((w) => (
                  <Panel key={w.id} className="p-4 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <a
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-semibold text-[var(--fg)] hover:text-[var(--accent-text)] hover:underline"
                      >
                        {w.title}
                      </a>
                      <span className="shrink-0 font-mono-code text-xs text-[var(--accent-text)]">
                        {w.citations} citations
                      </span>
                    </div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      {w.authors.join(", ") || "Authors unlisted"} · {w.venue} ({w.year ?? "n.d."})
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {w.topics.map((t) => (
                          <span
                            key={t}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <SecondaryButton
                        type="button"
                        onClick={() => saveToReferences(w)}
                        className="text-xs"
                      >
                        Save to References
                      </SecondaryButton>
                    </div>
                  </Panel>
                ))}
              </div>
            )}
          </div>

          <Panel className="lg:col-span-4 p-5 space-y-3 h-fit">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Trending Topics in Results
            </h2>
            {result.trendingTopics.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No topic tags extracted.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {result.trendingTopics.map((t) => (
                  <li
                    key={t.topic}
                    className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 last:border-none"
                  >
                    <span className="text-[var(--fg)]">{t.topic}</span>
                    <span className="font-mono-code text-[var(--fg-muted)]">
                      {t.count} paper(s)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
