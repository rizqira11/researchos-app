"use client";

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
  statusTone,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

type OpsTab =
  | "references"
  | "costs"
  | "conferences"
  | "compliance"
  | "memory"
  | "audit";

interface OperationsPayload {
  conferences: Array<{
    id: string;
    name: string;
    location: string;
    submission_deadline: string | null;
    conference_date: string | null;
    status: string;
  }>;
  costs: Array<{
    id: string;
    title: string;
    category: string;
    planned_amount: number;
    actual_amount: number;
    currency: string;
    status: string;
  }>;
  compliance: Array<{
    id: string;
    ethics_approval_no: string | null;
    consent_status: string;
    data_permission: string;
    repo_url: string | null;
    environment_spec: string;
    repro_status: string;
  }>;
  memory: Array<{
    id: string;
    entry_type: string;
    title: string;
    detail: string;
    created_at: string;
  }>;
  references: Array<{
    id: string;
    title: string;
    authors: string;
    year: number | null;
    venue: string;
    doi: string | null;
    zotero_key: string | null;
  }>;
  auditLogs: Array<{
    id: string;
    entity_type: string;
    action: string;
    summary: string;
    created_at: string;
  }>;
  zoteroConfigured: boolean;
}

export default function ResearchOperationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<OpsTab>("references");
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Quick form states
  const [refTitle, setRefTitle] = useState("");
  const [refDoi, setRefDoi] = useState("");
  const [doiBusy, setDoiBusy] = useState(false);
  const [costTitle, setCostTitle] = useState("");
  const [costCategory, setCostCategory] = useState("APC");
  const [costPlanned, setCostPlanned] = useState("");
  const [confName, setConfName] = useState("");
  const [confDeadline, setConfDeadline] = useState("");
  const [ethicsNo, setEthicsNo] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [envSpec, setEnvSpec] = useState("");
  const [memType, setMemType] = useState("Decision");
  const [memTitle, setMemTitle] = useState("");
  const [memDetail, setMemDetail] = useState("");

  const { data, isLoading, isError, refetch } = useQuery<OperationsPayload>({
    queryKey: ["operations"],
    queryFn: () => fetch("/api/operations").then((r) => r.json()),
  });

  async function postOp(payload: Record<string, unknown>, successText: string) {
    setNotice(null);
    setErrMsg(null);
    const res = await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error || "Request failed");
      return false;
    }
    setNotice(successText);
    await queryClient.invalidateQueries({ queryKey: ["operations"] });
    return true;
  }

  if (isLoading) {
    return (
      <StateBlock state="loading" title="Loading Research Operations" description="Fetching references, costs, conferences, compliance, and audit logs." />
    );
  }
  if (isError || !data) {
    return (
      <StateBlock state="error" title="Operations unavailable" description="Could not load operations data." onRetry={() => refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Research Operations & Governance
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Zotero reference integration, APC & research cost planner, conference deadlines, ethics/reproducibility, research memory, and audit trail.
        </p>
      </div>

      {notice && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {notice}
        </div>
      )}
      {errMsg && (
        <div role="alert" className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]">
          {errMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Operations modules">
        {(
          [
            { id: "references", label: `Zotero & References (${data.references.length})` },
            { id: "costs", label: `Costs & APC Budget (${data.costs.length})` },
            { id: "conferences", label: `Conferences (${data.conferences.length})` },
            { id: "compliance", label: `Compliance & Repro (${data.compliance.length})` },
            { id: "memory", label: `Research Memory (${data.memory.length})` },
            { id: "audit", label: `Audit Trail (${data.auditLogs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] sm:min-h-[36px] rounded-md px-3 text-xs font-medium ${
              tab === t.id
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "references" && (
        <Panel className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">
                Reference Manager & Zotero Sync
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Connect Zotero Web API v3 via <code className="font-mono-code">ZOTERO_API_KEY</code> and <code className="font-mono-code">ZOTERO_USER_ID</code>, or add DOI entries directly.
              </p>
            </div>
            <SecondaryButton
              type="button"
              onClick={() => postOp({ kind: "zotero_sync" }, "Synced items from Zotero library.")}
            >
              Sync Zotero ({data.zoteroConfigured ? "Connected" : "Configure Key"})
            </SecondaryButton>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!refTitle.trim()) return;
              const ok = await postOp(
                { kind: "reference", title: refTitle, doi: refDoi || null },
                "Saved reference."
              );
              if (ok) {
                setRefTitle("");
                setRefDoi("");
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
          >
            <div className="sm:col-span-6">
              <Field id="ref-t" label="Paper title">
                <input id="ref-t" type="text" value={refTitle} onChange={(e) => setRefTitle(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-4">
              <Field id="ref-d" label="DOI">
                <input id="ref-d" type="text" value={refDoi} onChange={(e) => setRefDoi(e.target.value)} placeholder="10.xxxx/..." className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-2 flex gap-1.5">
              <SecondaryButton
                type="button"
                disabled={doiBusy || !refDoi.trim()}
                onClick={async () => {
                  setDoiBusy(true);
                  setErrMsg(null);
                  setNotice(null);
                  try {
                    const res = await fetch("/api/external/doi", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ doi: refDoi.trim(), source: "crossref" }),
                    });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json.error || "DOI lookup failed");
                    setRefTitle(json.title || "");
                    await postOp(
                      {
                        kind: "reference",
                        title: json.title,
                        authors: json.authors,
                        year: json.year,
                        venue: json.venue,
                        doi: json.doi,
                      },
                      `Verified via Crossref and saved "${json.title}".`
                    );
                    setRefTitle("");
                    setRefDoi("");
                  } catch (err) {
                    setErrMsg(err instanceof Error ? err.message : "DOI lookup failed");
                  } finally {
                    setDoiBusy(false);
                  }
                }}
                className="flex-1 text-xs"
              >
                {doiBusy ? "..." : "DOI Lookup"}
              </SecondaryButton>
              <PrimaryButton type="submit" className="flex-1">Add</PrimaryButton>
            </div>
          </form>

          {data.references.length === 0 ? (
            <StateBlock state="empty" title="No references stored yet" description="Save papers from AI Literature Radar, sync Zotero, or add a DOI above." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.references.map((r) => (
                <li key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--fg)]">{r.title}</p>
                    <p className="text-[var(--fg-muted)]">
                      {r.authors || "Authors unlisted"} {r.year ? `(${r.year})` : ""} {r.doi ? `· DOI: ${r.doi}` : ""}
                    </p>
                  </div>
                  {r.zotero_key && <StatusBadge label="Zotero" tone="accent" />}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "costs" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Research Cost Tracker & APC Budget Planner
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!costTitle.trim()) return;
              const ok = await postOp(
                {
                  kind: "cost",
                  title: costTitle,
                  category: costCategory,
                  planned_amount: Number(costPlanned) || 0,
                  currency: "USD",
                },
                "Added budget entry."
              );
              if (ok) {
                setCostTitle("");
                setCostPlanned("");
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
          >
            <div className="sm:col-span-5">
              <Field id="cost-t" label="Expense / APC item">
                <input id="cost-t" type="text" value={costTitle} onChange={(e) => setCostTitle(e.target.value)} placeholder="e.g. IEEE Open Access APC" className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Field id="cost-c" label="Category">
                <select id="cost-c" value={costCategory} onChange={(e) => setCostCategory(e.target.value)} className={inputClassName}>
                  <option value="APC">APC / Publication</option>
                  <option value="Hardware">Hardware / Sensors</option>
                  <option value="Compute">Cloud / GPU Compute</option>
                  <option value="Conference">Conference Travel</option>
                </select>
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field id="cost-a" label="Planned (USD)">
                <input id="cost-a" type="number" min={0} value={costPlanned} onChange={(e) => setCostPlanned(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <PrimaryButton type="submit" className="w-full">Add</PrimaryButton>
            </div>
          </form>

          {data.costs.length === 0 ? (
            <StateBlock state="empty" title="No budget items recorded" description="Track APC fees, compute costs, and research equipment expenses here." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.costs.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--fg)]">{c.title}</p>
                    <p className="text-[var(--fg-muted)]">{c.category} · {c.status}</p>
                  </div>
                  <span className="font-mono-code font-semibold text-[var(--fg)]">
                    {c.planned_amount.toLocaleString()} {c.currency}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "conferences" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Conference Tracker
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!confName.trim()) return;
              const ok = await postOp(
                { kind: "conference", name: confName, submission_deadline: confDeadline || null },
                "Added conference."
              );
              if (ok) {
                setConfName("");
                setConfDeadline("");
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
          >
            <div className="sm:col-span-6">
              <Field id="conf-n" label="Conference name">
                <input id="conf-n" type="text" value={confName} onChange={(e) => setConfName(e.target.value)} placeholder="e.g. IEEE EMBC 2027" className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-4">
              <Field id="conf-d" label="Paper deadline">
                <input id="conf-d" type="date" value={confDeadline} onChange={(e) => setConfDeadline(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <PrimaryButton type="submit" className="w-full">Track</PrimaryButton>
            </div>
          </form>

          {data.conferences.length === 0 ? (
            <StateBlock state="empty" title="No conferences tracked" description="Record upcoming CFPs and paper submission deadlines." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.conferences.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--fg)]">{c.name}</p>
                    <p className="text-[var(--fg-muted)]">Deadline: {formatDate(c.submission_deadline)}</p>
                  </div>
                  <StatusBadge label={c.status} tone="accent" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "compliance" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Research Compliance & Reproducibility
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postOp(
                {
                  kind: "compliance",
                  ethics_approval_no: ethicsNo || null,
                  repo_url: repoUrl || null,
                  environment_spec: envSpec,
                },
                "Logged compliance & reproducibility record."
              );
              if (ok) {
                setEthicsNo("");
                setRepoUrl("");
                setEnvSpec("");
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <Field id="comp-eth" label="Ethics / IRB approval no.">
              <input id="comp-eth" type="text" value={ethicsNo} onChange={(e) => setEthicsNo(e.target.value)} placeholder="e.g. IRB-2026-041" className={inputClassName} />
            </Field>
            <Field id="comp-repo" label="Code / artifact repository URL">
              <input id="comp-repo" type="url" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/..." className={inputClassName} />
            </Field>
            <Field id="comp-env" label="Environment / seed spec">
              <input id="comp-env" type="text" value={envSpec} onChange={(e) => setEnvSpec(e.target.value)} placeholder="Python 3.12, PyTorch 2.5, seed=42" className={inputClassName} />
            </Field>
            <div>
              <PrimaryButton type="submit">Log compliance record</PrimaryButton>
            </div>
          </form>

          {data.compliance.length === 0 ? (
            <StateBlock state="empty" title="No compliance records logged" description="Track IRB ethics numbers, consent status, and reproducible code environments." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.compliance.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--fg)]">
                      IRB: {c.ethics_approval_no || "Not specified"} · {c.environment_spec || "Env unspecified"}
                    </p>
                    <p className="text-[var(--fg-muted)]">{c.repo_url || "No repository linked"}</p>
                  </div>
                  <StatusBadge label={c.repro_status} tone={statusTone(c.repro_status)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "memory" && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            AI Research Memory
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Store key research decisions, failed experiments, methodology rationales, and rejection lessons so you and the AI assistant remember why each choice was made.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!memTitle.trim() || !memDetail.trim()) return;
              const ok = await postOp(
                { kind: "memory", entry_type: memType, title: memTitle, detail: memDetail },
                "Saved to Research Memory."
              );
              if (ok) {
                setMemTitle("");
                setMemDetail("");
              }
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field id="mem-type" label="Memory category">
                <select id="mem-type" value={memType} onChange={(e) => setMemType(e.target.value)} className={inputClassName}>
                  <option value="Decision">Decision</option>
                  <option value="Failed Experiment">Failed Experiment</option>
                  <option value="Methodology Rationale">Methodology Rationale</option>
                  <option value="Rejection Lesson">Rejection Lesson</option>
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field id="mem-title" label="Summary title">
                  <input id="mem-title" type="text" value={memTitle} onChange={(e) => setMemTitle(e.target.value)} placeholder="e.g. Why LSTM exceeded Cortex-M4 SRAM budget" className={inputClassName} />
                </Field>
              </div>
            </div>
            <Field id="mem-detail" label="Evidence & rationale">
              <textarea id="mem-detail" rows={2} value={memDetail} onChange={(e) => setMemDetail(e.target.value)} className={inputClassName} />
            </Field>
            <PrimaryButton type="submit">Save to Research Memory</PrimaryButton>
          </form>

          {data.memory.length === 0 ? (
            <StateBlock state="empty" title="Research Memory is empty" description="Log decisions, failed baselines, or reviewer rejection lessons above." />
          ) : (
            <ul className="space-y-2.5 text-xs">
              {data.memory.map((m) => (
                <li key={m.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--fg)]">{m.title}</span>
                    <StatusBadge label={m.entry_type} tone="accent" />
                  </div>
                  <p className="text-[var(--fg-muted)]">{m.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "audit" && (
        <Panel className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Research Audit Trail
          </h2>
          {data.auditLogs.length === 0 ? (
            <StateBlock state="empty" title="No audit events logged yet" description="Actions across Indexing Monitor, Grants, Collaborators, and Operations appear here automatically." />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.auditLogs.map((log) => (
                <li key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[var(--fg)] mr-1.5">
                      [{log.entity_type} · {log.action}]
                    </span>
                    <span className="text-[var(--fg-muted)]">{log.summary}</span>
                  </div>
                  <span className="font-mono-code text-[11px] text-[var(--fg-muted)] whitespace-nowrap">
                    {formatDate(log.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
