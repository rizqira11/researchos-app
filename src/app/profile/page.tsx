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
import type { ExternalSyncLog, Profile } from "@/lib/types";
import { formatDate, parseCsvList } from "@/lib/utils";

export default function AcademicProfilePage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{
    profile: Profile;
    syncLogs: ExternalSyncLog[];
  }>({
    queryKey: ["profile"],
    queryFn: () => fetch("/api/profile").then((r) => r.json()),
  });

  const [fullName, setFullName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [institution, setInstitution] = useState<string | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [orcid, setOrcid] = useState<string | null>(null);
  const [scopusId, setScopusId] = useState<string | null>(null);
  const [wosId, setWosId] = useState<string | null>(null);
  const [scholarUrl, setScholarUrl] = useState<string | null>(null);
  const [interests, setInterests] = useState<string | null>(null);
  const [citations, setCitations] = useState<string | null>(null);
  const [hIndex, setHIndex] = useState<string | null>(null);

  const [orcidSyncInput, setOrcidSyncInput] = useState("");
  const [bibtexInput, setBibtexInput] = useState("");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isLoading) {
    return (
      <StateBlock state="loading" title="Loading academic profile" description="Retrieving scholar identifiers and portfolio records." />
    );
  }
  if (isError || !data?.profile) {
    return (
      <StateBlock state="error" title="Profile unavailable" description="Could not load academic profile." onRetry={() => refetch()} />
    );
  }

  const p = data.profile;
  const syncLogs = data.syncLogs || [];

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSyncMessage(null);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName ?? p.full_name,
          email: email ?? p.email,
          institution: institution ?? p.institution,
          academic_position: position ?? p.academic_position,
          orcid_id: orcid ?? p.orcid_id,
          scopus_author_id: scopusId ?? p.scopus_author_id,
          wos_researcher_id: wosId ?? p.wos_researcher_id,
          scholar_url: scholarUrl ?? p.scholar_url,
          research_interests: parseCsvList(
            interests ?? p.research_interests.join(", ")
          ),
          total_citations: Number(citations ?? p.total_citations) || 0,
          h_index: Number(hIndex ?? p.h_index) || 0,
        }),
      });
      setSyncMessage("Academic profile saved.");
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } finally {
      setBusy(false);
    }
  }

  async function syncOrcid(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const res = await fetch("/api/profile/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "openalex_orcid",
          orcidId: orcidSyncInput.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "ORCID sync failed");
      setSyncMessage(
        `Synced OpenAlex profile for ${json.author?.name || orcidSyncInput} (citations: ${json.author?.citations ?? 0}, h-index: ${json.author?.h_index ?? 0}).`
      );
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  }

  async function importBibtex(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const res = await fetch("/api/profile/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "bibtex_import",
          bibtex: bibtexInput,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "BibTeX import failed");
      setBibtexInput("");
      setSyncMessage(json.message);
      await queryClient.invalidateQueries({ queryKey: ["manuscripts"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Academic Profile & Portfolio
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Manage scholar identifiers, research interests, credentials, and verified profile synchronization.
        </p>
      </div>

      {syncMessage && (
        <div role="status" className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]">
          {syncMessage}
        </div>
      )}
      {syncError && (
        <div role="alert" className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]">
          {syncError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-7 p-5">
          <h2 className="text-base font-semibold text-[var(--fg)] mb-4">
            Identity & Scholarly Identifiers
          </h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="prof-name" label="Full name">
                <input id="prof-name" type="text" value={fullName ?? p.full_name} onChange={(e) => setFullName(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="prof-email" label="Email">
                <input id="prof-email" type="email" value={email ?? p.email} onChange={(e) => setEmail(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="prof-inst" label="Institution">
                <input id="prof-inst" type="text" value={institution ?? p.institution} onChange={(e) => setInstitution(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="prof-pos" label="Academic position">
                <input id="prof-pos" type="text" value={position ?? p.academic_position} onChange={(e) => setPosition(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field id="prof-orcid" label="ORCID iD">
                <input id="prof-orcid" type="text" value={orcid ?? (p.orcid_id || "")} onChange={(e) => setOrcid(e.target.value)} placeholder="0000-0000-0000-0000" className={inputClassName} />
              </Field>
              <Field id="prof-scopus" label="Scopus Author ID">
                <input id="prof-scopus" type="text" value={scopusId ?? (p.scopus_author_id || "")} onChange={(e) => setScopusId(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="prof-wos" label="Web of Science ID">
                <input id="prof-wos" type="text" value={wosId ?? (p.wos_researcher_id || "")} onChange={(e) => setWosId(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <Field id="prof-scholar" label="Google Scholar Profile URL">
              <input id="prof-scholar" type="url" value={scholarUrl ?? (p.scholar_url || "")} onChange={(e) => setScholarUrl(e.target.value)} placeholder="https://scholar.google.com/citations?user=..." className={inputClassName} />
            </Field>
            <Field id="prof-int" label="Research interests (comma-separated)">
              <input id="prof-int" type="text" value={interests ?? p.research_interests.join(", ")} onChange={(e) => setInterests(e.target.value)} className={inputClassName} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="prof-cit" label="Verified citations">
                <input id="prof-cit" type="number" min={0} value={citations ?? String(p.total_citations)} onChange={(e) => setCitations(e.target.value)} className={inputClassName} />
              </Field>
              <Field id="prof-h" label="Verified H-index">
                <input id="prof-h" type="number" min={0} value={hIndex ?? String(p.h_index)} onChange={(e) => setHIndex(e.target.value)} className={inputClassName} />
              </Field>
            </div>
            <PrimaryButton type="submit" disabled={busy}>
              Save profile
            </PrimaryButton>
          </form>
        </Panel>

        <div className="lg:col-span-5 space-y-6">
          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Official ORCID / OpenAlex Sync
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Retrieves author affiliation, verified citation counts, and h-index from OpenAlex using your ORCID iD.
            </p>
            <form onSubmit={syncOrcid} className="flex gap-2">
              <label htmlFor="sync-orcid" className="sr-only">
                ORCID iD to sync
              </label>
              <input
                id="sync-orcid"
                type="text"
                value={orcidSyncInput}
                onChange={(e) => setOrcidSyncInput(e.target.value)}
                placeholder="0000-0002-1825-0097"
                className={inputClassName}
              />
              <SecondaryButton type="submit" disabled={busy}>
                Sync
              </SecondaryButton>
            </form>
          </Panel>

          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Import Publications via BibTeX
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Google Scholar does not provide an official public API for automatic scraping. Export BibTeX from Google Scholar or Zotero and paste it below to import published papers cleanly.
            </p>
            <form onSubmit={importBibtex} className="space-y-2.5">
              <label htmlFor="bib-input" className="sr-only">
                BibTeX content
              </label>
              <textarea
                id="bib-input"
                rows={4}
                value={bibtexInput}
                onChange={(e) => setBibtexInput(e.target.value)}
                placeholder="@article{key, title={...}, journal={...}, year={2025}}"
                className={inputClassName}
              />
              <SecondaryButton type="submit" disabled={busy}>
                Import BibTeX records
              </SecondaryButton>
            </form>
          </Panel>

          <Panel className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--fg)]">External Sync History</h2>
            {syncLogs.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No external sync events logged yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {syncLogs.slice(0, 5).map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 last:border-none">
                    <div>
                      <p className="font-medium text-[var(--fg)]">{log.source}</p>
                      <p className="text-[var(--fg-muted)]">{log.sync_type} · {log.records_processed} record(s)</p>
                    </div>
                    <div className="text-right">
                      <StatusBadge label={log.sync_status} tone={statusTone(log.sync_status === "Success" ? "Completed" : "Rejected")} />
                      <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{formatDate(log.synced_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      {/* Academic Credentials Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Panel className="p-4 space-y-2">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Education</h2>
          {p.education.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">None recorded.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {p.education.map((ed, i) => (
                <li key={i}>
                  <p className="font-medium text-[var(--fg)]">{ed.degree}</p>
                  <p className="text-[var(--fg-muted)]">{ed.institution} ({ed.year})</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="p-4 space-y-2">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Awards & Certifications</h2>
          {p.awards.length === 0 && p.certifications.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">None recorded.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {p.awards.concat(p.certifications).map((item, i) => (
                <li key={i}>
                  <p className="font-medium text-[var(--fg)]">{item.title}</p>
                  <p className="text-[var(--fg-muted)]">{item.issuer} ({item.year})</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="p-4 space-y-2">
          <h2 className="text-sm font-semibold text-[var(--fg)]">Conferences & Editorial Service</h2>
          {p.conferences.length === 0 && p.editorial_roles.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">None recorded.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {p.conferences.map((c, i) => (
                <li key={`c-${i}`}>
                  <p className="font-medium text-[var(--fg)]">{c.name}</p>
                  <p className="text-[var(--fg-muted)]">{c.role} ({c.year})</p>
                </li>
              ))}
              {p.editorial_roles.map((e, i) => (
                <li key={`e-${i}`}>
                  <p className="font-medium text-[var(--fg)]">{e.journal}</p>
                  <p className="text-[var(--fg-muted)]">{e.role} ({e.period})</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
