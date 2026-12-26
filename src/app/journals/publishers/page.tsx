"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Panel, StateBlock, StatusBadge, statusTone } from "@/components/ui/primitives";
import type { Journal } from "@/lib/types";

export default function PublishersDirectoryPage() {
  const { data, isLoading, isError, refetch } = useQuery<{ journals: Journal[] }>({
    queryKey: ["journals"],
    queryFn: () => fetch("/api/journals").then((r) => r.json()),
  });

  const journals = useMemo(() => data?.journals || [], [data?.journals]);

  const publishers = useMemo(() => {
    const map = new Map<string, Journal[]>();
    for (const j of journals) {
      const pub = j.publisher || "Independent / Unlisted";
      const list = map.get(pub) || [];
      list.push(j);
      map.set(pub, list);
    }
    return Array.from(map.entries()).map(([name, items]) => ({
      name,
      items,
      hasPredatory: items.some((i) => i.predatory_flag),
    }));
  }, [journals]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Publisher Directory
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Publishers grouped from your journal directory with verification status and warning flags.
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
        <StateBlock state="loading" title="Loading publishers" description="Grouping journals by publisher." />
      ) : isError ? (
        <StateBlock state="error" title="Could not load publishers" description="Retry loading publisher list." onRetry={() => refetch()} />
      ) : publishers.length === 0 ? (
        <StateBlock state="empty" title="No publishers recorded" description="Add journals in Journal Finder to populate the publisher directory." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {publishers.map((pub) => (
            <Panel key={pub.name} className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--fg)]">{pub.name}</h2>
                {pub.hasPredatory ? (
                  <StatusBadge label="Warning Flag" tone="danger" />
                ) : (
                  <StatusBadge label={`${pub.items.length} journal(s)`} tone="accent" />
                )}
              </div>
              <ul className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                {pub.items.map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--fg)] font-medium">{j.journal_name}</span>
                    <StatusBadge
                      label={j.quartile}
                      tone={j.predatory_flag ? "danger" : statusTone(j.verification_status)}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
