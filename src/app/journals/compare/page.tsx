"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  DemoBadge,
  Panel,
  StateBlock,
  StatusBadge,
  statusTone,
} from "@/components/ui/primitives";
import type { Journal } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function JournalComparePage() {
  const { data, isLoading, isError, refetch } = useQuery<{ journals: Journal[] }>({
    queryKey: ["journals"],
    queryFn: () => fetch("/api/journals").then((r) => r.json()),
  });

  const journals = data?.journals || [];
  const shortlisted = journals.filter((j) => j.is_shortlisted || j.is_watchlisted);
  const items = shortlisted.length > 0 ? shortlisted : journals.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Journal Comparison Matrix
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Compare shortlisted and watchlisted journals side by side across indexing, quartile, APC, and verification status.
          </p>
        </div>
        <Link
          href="/journals"
          className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-2)]"
        >
          Back to Journal Finder
        </Link>
      </div>

      {isLoading ? (
        <StateBlock state="loading" title="Loading comparison matrix" description="Preparing journal attributes." />
      ) : isError ? (
        <StateBlock state="error" title="Comparison unavailable" description="Could not fetch journal records." onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <StateBlock
          state="empty"
          title="No journals to compare"
          description="Shortlist journals in Journal Finder to compare them side by side."
          action={
            <Link
              href="/journals"
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)]"
            >
              Open Journal Finder
            </Link>
          }
        />
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-xs text-[var(--fg-muted)]">
                <th className="py-3 px-4 font-semibold">Attribute</th>
                {items.map((j) => (
                  <th key={j.id} className="py-3 px-4 font-semibold min-w-[200px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[var(--fg)]">{j.journal_name}</span>
                      {j.is_demo && <DemoBadge />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">Publisher</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4 text-[var(--fg)]">{j.publisher}</td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">ISSN</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4 font-mono-code text-[var(--fg)]">{j.issn || "Missing"}</td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">Quartile</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4 text-[var(--fg)]">
                    {j.quartile}{j.quartile_year ? ` (${j.quartile_year})` : ""}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">Indexing</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4 text-[var(--fg)]">
                    {j.indexing_sources.join(", ") || "None verified"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">Access & APC</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4 text-[var(--fg)]">
                    {j.access_model} · {j.apc !== null ? `${j.apc} ${j.apc_currency}` : "Unspecified"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-[var(--fg-muted)]">Verification</td>
                {items.map((j) => (
                  <td key={j.id} className="py-3 px-4">
                    <StatusBadge
                      label={j.predatory_flag ? "Predatory Warning" : j.verification_status}
                      tone={j.predatory_flag ? "danger" : statusTone(j.verification_status)}
                    />
                    <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                      {formatDate(j.last_verified_at)}
                    </p>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
