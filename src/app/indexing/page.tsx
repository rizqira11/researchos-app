"use client";

import { t } from "@/lib/i18n";
import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { formatDate } from "@/lib/utils";

interface IndexProfile {
  id: string;
  platform: "Scopus" | "Google Scholar" | "SINTA" | "ORCID / OpenAlex";
  external_id: string;
  profile_url: string | null;
  documents_count: number;
  citations_count: number;
  h_index: number;
  i10_index: number;
  sinta_score_overall: number | null;
  sinta_score_3yr: number | null;
  sinta_cluster: string | null;
  sync_method: string;
  last_synced_at: string | null;
}

interface IndexSnapshot {
  id: string;
  platform: string;
  recorded_date: string;
  documents_count: number;
  citations_count: number;
  h_index: number;
  sinta_score_overall: number | null;
}

interface IndexingResponse {
  profiles: IndexProfile[];
  snapshots: IndexSnapshot[];
  apiStatus: {
    scopusApiConfigured: boolean;
    serpApiConfigured: boolean;
    sintaApiConfigured: boolean;
    openAlexReady: boolean;
  };
  crossIndexAudit: {
    totalPublishedLocal: number;
    missingDoiCount: number;
    missingScopusVerification: number;
    items: Array<{
      id: string;
      title: string;
      doi: string | null;
      journal: string | null;
      indexing: string[];
      is_demo: boolean;
    }>;
  };
}

export default function IndexingMonitorPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<IndexProfile | null>(null);
  const [extId, setExtId] = useState("");
  const [docs, setDocs] = useState("0");
  const [cites, setCites] = useState("0");
  const [hIndex, setHIndex] = useState("0");
  const [i10, setI10] = useState("0");
  const [sintaOverall, setSintaOverall] = useState("");
  const [sinta3yr, setSinta3yr] = useState("");
  const [sintaCluster, setSintaCluster] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<IndexingResponse>({
    queryKey: ["indexing-monitor"],
    queryFn: () => fetch("/api/indexing").then((r) => r.json()),
  });

  function openEditor(p: IndexProfile) {
    setEditing(p);
    setExtId(p.external_id || "");
    setDocs(String(p.documents_count || 0));
    setCites(String(p.citations_count || 0));
    setHIndex(String(p.h_index || 0));
    setI10(String(p.i10_index || 0));
    setSintaOverall(p.sinta_score_overall !== null ? String(p.sinta_score_overall) : "");
    setSinta3yr(p.sinta_score_3yr !== null ? String(p.sinta_score_3yr) : "");
    setSintaCluster(p.sinta_cluster || "");
    setErrMsg(null);
  }

  async function triggerLiveSync(platform: IndexProfile["platform"], idValue: string) {
    setBusy(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      const res = await fetch("/api/indexing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_live",
          platform,
          external_id: idValue,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Live sync failed");
      setStatusMsg(`Live sync succeeded for ${platform}.`);
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["indexing-monitor"] });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveSnapshot(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/indexing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_snapshot",
          platform: editing.platform,
          external_id: extId.trim(),
          documents_count: Number(docs) || 0,
          citations_count: Number(cites) || 0,
          h_index: Number(hIndex) || 0,
          i10_index: Number(i10) || 0,
          sinta_score_overall: sintaOverall ? Number(sintaOverall) : null,
          sinta_score_3yr: sinta3yr ? Number(sinta3yr) : null,
          sinta_cluster: sintaCluster.trim() || null,
          source_note: "Verified Manual Snapshot",
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to save snapshot");
      }
      setStatusMsg(`Saved verified snapshot for ${editing.platform}.`);
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["indexing-monitor"] });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save snapshot");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <StateBlock
        state="loading"
        title="Loading Indexing Monitor"
        description="Fetching Scopus, Google Scholar, SINTA, and ORCID metrics."
      />
    );
  }
  if (isError || !data) {
    return (
      <StateBlock
        state="error"
        title="Indexing Monitor unavailable"
        description="Could not load indexing telemetry."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Indexing Monitor (Scopus, Google Scholar, SINTA)
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Unified monitoring across academic indexes with verified timestamps, official API sync where available, and cross-index gap detection.
        </p>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {statusMsg}
        </div>
      )}
      {errMsg && !editing && (
        <div role="alert" className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]">
          {errMsg}
        </div>
      )}

      {/* 4 Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {data.profiles.map((p) => {
          const isSinta = p.platform === "SINTA";
          return (
            <Panel key={p.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--fg)]">{p.platform}</h2>
                    <p className="font-mono-code text-xs text-[var(--fg-muted)]">
                      {p.external_id ? `ID: ${p.external_id}` : "ID not linked"}
                    </p>
                  </div>
                  <StatusBadge
                    label={p.last_synced_at ? "Tracked" : "Not Linked"}
                    tone={p.last_synced_at ? "success" : "neutral"}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <div>
                    <p className="text-[var(--fg-muted)]">Documents</p>
                    <p className="text-lg font-semibold tabular-nums text-[var(--fg)]">
                      {p.documents_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--fg-muted)]">Citations</p>
                    <p className="text-lg font-semibold tabular-nums text-[var(--fg)]">
                      {p.citations_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--fg-muted)]">H-Index</p>
                    <p className="text-sm font-semibold tabular-nums text-[var(--fg)]">
                      {p.h_index}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--fg-muted)]">
                      {isSinta ? "SINTA Overall / 3Yr" : "i10-Index"}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-[var(--fg)]">
                      {isSinta
                        ? `${p.sinta_score_overall ?? 0} / ${p.sinta_score_3yr ?? 0}`
                        : p.i10_index}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--fg-muted)]">
                  Method: {p.sync_method} · Synced: {formatDate(p.last_synced_at)}
                </p>
              </div>

              <div className="flex gap-2">
                <SecondaryButton
                  type="button"
                  onClick={() => openEditor(p)}
                  className="flex-1 text-xs"
                >
                  Configure / Sync
                </SecondaryButton>
                {p.profile_url && (
                  <a
                    href={p.profile_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md border border-[var(--border)] px-3 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--surface-2)]"
                  >
                    Open
                  </a>
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      {/* API Readiness & Snapshot Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-7 p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            How have recorded citations evolved across sync snapshots?
          </h2>
          {data.snapshots.length === 0 ? (
            <StateBlock
              state="empty"
              title="No sync snapshots recorded yet"
              description="Connect your ORCID (free live sync) or save a Scopus, Google Scholar, or SINTA snapshot above to start tracking growth over time."
            />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.snapshots}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="recorded_date" stroke="var(--fg-muted)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--fg-muted)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--solid)",
                      borderColor: "var(--border)",
                      color: "var(--fg)",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="citations_count"
                    name={t("Citations")}
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-5 p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            API Key & Connector Checklist
          </h2>
          <ul className="space-y-2.5 text-xs">
            <li className="flex items-center justify-between gap-2">
              <span className="text-[var(--fg)]">OpenAlex / ORCID (Free Public API)</span>
              <StatusBadge label="Ready" tone="success" />
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-[var(--fg)]">Elsevier Scopus (`SCOPUS_API_KEY`)</span>
              <StatusBadge
                label={data.apiStatus.scopusApiConfigured ? "Configured" : "Not Set"}
                tone={data.apiStatus.scopusApiConfigured ? "success" : "warning"}
              />
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-[var(--fg)]">Google Scholar (`SERPAPI_API_KEY`)</span>
              <StatusBadge
                label={data.apiStatus.serpApiConfigured ? "Configured" : "Manual / BibTeX"}
                tone={data.apiStatus.serpApiConfigured ? "success" : "neutral"}
              />
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-[var(--fg)]">SINTA (`SINTA_API_URL` / Snapshot)</span>
              <StatusBadge
                label={data.apiStatus.sintaApiConfigured ? "Institutional API" : "Snapshot Mode"}
                tone={data.apiStatus.sintaApiConfigured ? "success" : "neutral"}
              />
            </li>
          </ul>
          <p className="text-[11px] text-[var(--fg-muted)] pt-2 border-t border-[var(--border-subtle)]">
            Set optional keys in <code className="font-mono-code">.env.local</code> (server-side only). You can also import BibTeX exports in{" "}
            <Link href="/profile" className="text-[var(--accent-text)] hover:underline">
              Academic Profile
            </Link>
            .
          </p>
        </Panel>
      </div>

      {/* Cross-Index Publication Audit */}
      <Panel className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Cross-Index Publication Audit
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              {data.crossIndexAudit.totalPublishedLocal} published paper(s) tracked locally · {data.crossIndexAudit.missingDoiCount} missing DOI · {data.crossIndexAudit.missingScopusVerification} without Scopus tag.
            </p>
          </div>
          <Link
            href="/publications"
            className="text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            Edit manuscripts
          </Link>
        </div>

        {data.crossIndexAudit.items.length === 0 ? (
          <StateBlock
            state="empty"
            title="No published papers to audit"
            description="Mark a manuscript as Published or import BibTeX entries to audit DOI and indexing coverage."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--fg-muted)]">
                  <th className="py-2.5 px-3 font-semibold">Published Paper</th>
                  <th className="py-2.5 px-3 font-semibold">Journal</th>
                  <th className="py-2.5 px-3 font-semibold">DOI</th>
                  <th className="py-2.5 px-3 font-semibold">Verified Indexing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.crossIndexAudit.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-medium text-[var(--fg)]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/publications/${item.id}`} className="hover:underline">
                          {item.title}
                        </Link>
                        {item.is_demo && <DemoBadge />}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--fg-muted)]">
                      {item.journal || "Unspecified"}
                    </td>
                    <td className="py-2.5 px-3 font-mono-code text-[var(--fg-muted)]">
                      {item.doi || "Missing DOI"}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        label={item.indexing.join(", ") || "Unverified"}
                        tone={statusTone(item.indexing.length > 0 ? "Verified" : "Unverified")}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Connect & Update ${editing.platform}` : "Update Index"}
        description="Trigger a live API sync (when available) or record a verified snapshot from your official profile."
      >
        {editing && (
          <form onSubmit={saveSnapshot} className="space-y-4">
            <Field
              id="idx-ext-id"
              label={
                editing.platform === "ORCID / OpenAlex"
                  ? "ORCID iD (e.g. 0000-0002-1825-0097)"
                  : editing.platform === "Scopus"
                  ? "Scopus Author ID"
                  : editing.platform === "SINTA"
                  ? "SINTA Author ID"
                  : "Google Scholar User ID"
              }
            >
              <input
                id="idx-ext-id"
                type="text"
                value={extId}
                onChange={(e) => setExtId(e.target.value)}
                className={inputClassName}
              />
            </Field>

            {editing.platform !== "SINTA" && (
              <div className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3 text-xs">
                <span className="text-[var(--fg-muted)]">
                  Fetch latest metrics directly via API
                </span>
                <SecondaryButton
                  type="button"
                  disabled={busy || !extId.trim()}
                  onClick={() => triggerLiveSync(editing.platform, extId)}
                >
                  {busy ? "Syncing..." : "Run Live Sync"}
                </SecondaryButton>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field id="idx-docs" label="Documents">
                <input id="idx-docs" type="number" min={0} value={docs} onChange={(e) => setDocs(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="idx-cites" label="Citations">
                <input id="idx-cites" type="number" min={0} value={cites} onChange={(e) => setCites(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="idx-h" label="H-Index">
                <input id="idx-h" type="number" min={0} value={hIndex} onChange={(e) => setHIndex(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="idx-i10" label="i10-Index">
                <input id="idx-i10" type="number" min={0} value={i10} onChange={(e) => setI10(e.target.value)} className={inputClassName} />
              </Field>
            </div>

            {editing.platform === "SINTA" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field id="idx-sinta-all" label="SINTA Score Overall">
                  <input id="idx-sinta-all" type="number" step="0.01" value={sintaOverall} onChange={(e) => setSintaOverall(e.target.value)} className={inputClassName} />
                </Field>
                <Field id="idx-sinta-3yr" label="SINTA Score 3Yr">
                  <input id="idx-sinta-3yr" type="number" step="0.01" value={sinta3yr} onChange={(e) => setSinta3yr(e.target.value)} className={inputClassName} />
                </Field>
                <Field id="idx-sinta-cl" label="Cluster / Rank">
                  <input id="idx-sinta-cl" type="text" value={sintaCluster} onChange={(e) => setSintaCluster(e.target.value)} placeholder="e.g. Mandiri" className={inputClassName} />
                </Field>
              </div>
            )}

            {errMsg && (
              <p role="alert" className="text-xs text-[var(--danger-fg)]">
                {errMsg}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setEditing(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={busy}>
                Save verified snapshot
              </PrimaryButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
