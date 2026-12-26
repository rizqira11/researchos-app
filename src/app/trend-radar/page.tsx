"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Panel,
  PrimaryButton,
  SecondaryButton,
  StateBlock,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  DEFAULT_TREND_WEIGHTS,
  TREND_DOMAINS,
  type TrendDomainId,
} from "@/lib/trend-radar/domains";
import type { TrendOpportunity } from "@/lib/trend-radar/scoring";
import type { TrendRadarScanResult } from "@/lib/trend-radar/sources";

interface BacklogItem {
  id: string;
  opportunity_key: string;
  domain_id: string;
  domain_label: string;
  title: string;
  source_name: string;
  source_url: string;
  published_at: string;
  total_score: number;
  status: "Saved" | "Shortlisted" | "Dismissed";
  notes: string;
  opportunity: Partial<TrendOpportunity>;
  created_at: string;
}

const SIMILARITY_STYLE: Record<string, string> = {
  none: "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]",
  low: "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg)]",
  moderate: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  high: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
};

export default function ResearchTrendRadarPage() {
  const queryClient = useQueryClient();
  const [selectedDomains, setSelectedDomains] = useState<TrendDomainId[]>([]);
  const [windowDays, setWindowDays] = useState<number>(30);
  const [activeTab, setActiveTab] = useState<"radar" | "backlog">("radar");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<TrendRadarScanResult | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const backlogQuery = useQuery<{ items: BacklogItem[] }>({
    queryKey: ["trend-backlog"],
    queryFn: async () => {
      const res = await fetch("/api/trend-radar/backlog");
      if (!res.ok) throw new Error("Gagal memuat backlog");
      return res.json();
    },
  });

  const savedKeys = useMemo(
    () => new Set((backlogQuery.data?.items || []).map((i) => i.opportunity_key)),
    [backlogQuery.data]
  );

  function toggleDomain(id: TrendDomainId) {
    setSelectedDomains((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]
    );
  }

  async function runScan() {
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch("/api/trend-radar/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domains: selectedDomains.length > 0 ? selectedDomains : undefined,
          windowDays,
          limit: 10,
          weights: DEFAULT_TREND_WEIGHTS,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Pemindaian gagal");
      setScanResult(json);
      setActiveTab("radar");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Pemindaian gagal");
    } finally {
      setBusy(false);
    }
  }

  async function saveToBacklog(opp: TrendOpportunity) {
    setSavingId(opp.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/trend-radar/backlog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunity_key: opp.id,
          domain_id: opp.domainId,
          domain_label: opp.domainLabel,
          title: opp.title,
          source_name: opp.primarySource.name,
          source_url: opp.primarySource.url,
          published_at: opp.primarySource.publishedAt,
          total_score: opp.totalScore,
          notes: "",
          opportunity: opp,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan ke backlog");
      setNotice(
        json.alreadySaved
          ? `Ide "${opp.title.slice(0, 60)}" diperbarui di backlog (tidak membuat proyek).`
          : `Ide "${opp.title.slice(0, 60)}" disimpan ke backlog (tidak membuat proyek otomatis).`
      );
      queryClient.invalidateQueries({ queryKey: ["trend-backlog"] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan ide");
    } finally {
      setSavingId(null);
    }
  }

  async function updateBacklogStatus(id: string, status: BacklogItem["status"]) {
    await fetch(`/api/trend-radar/backlog/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    queryClient.invalidateQueries({ queryKey: ["trend-backlog"] });
  }

  async function deleteBacklogItem(id: string) {
    await fetch(`/api/trend-radar/backlog/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["trend-backlog"] });
  }

  const backlogItems = backlogQuery.data?.items || [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
              Research Trend Radar
            </h1>
            <StatusBadge label="Jadwal: Nonaktif (Manual)" tone="neutral" />
          </div>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Temukan hingga 10 peluang riset baru lintas 8 bidang dari sinyal publik GitHub &amp; Hacker News,
            dicocokkan dengan OpenAlex &amp; arXiv. Seleksi tidak mensyaratkan kemiripan dengan proyek lama.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/radar"
            className="text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-2"
          >
            Buka Literature Radar →
          </Link>
        </div>
      </div>

      {/* Controls & Domain Filters */}
      <Panel className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--fg-muted)]">
              Filter Bidang ({selectedDomains.length === 0 ? "Semua 8 Bidang" : `${selectedDomains.length} dipilih`})
            </p>
          </div>
          {selectedDomains.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedDomains([])}
              className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline"
            >
              Reset ke semua bidang
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {TREND_DOMAINS.map((d) => {
            const active = selectedDomains.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggleDomain(d.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg)] text-[var(--fg)] hover:border-[var(--fg-muted)]"
                }`}
                title={d.description}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--fg-muted)]">
            <label className="flex items-center gap-2">
              <span>Rentang waktu:</span>
              <select
                value={windowDays}
                onChange={(e) => setWindowDays(Number(e.target.value))}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] px-2 py-1 text-xs text-[var(--fg)]"
              >
                <option value={7}>7 hari terakhir</option>
                <option value={14}>14 hari terakhir</option>
                <option value={30}>30 hari terakhir</option>
                <option value={60}>60 hari terakhir</option>
              </select>
            </label>
            <span className="hidden md:inline">
              Bobot: Kebaruan {DEFAULT_TREND_WEIGHTS.novelty}% · Relevansi {DEFAULT_TREND_WEIGHTS.fieldRelevance}% ·
              Data {DEFAULT_TREND_WEIGHTS.dataAvailability}% · Eksperimen {DEFAULT_TREND_WEIGHTS.experimentalFeasibility}% ·
              Publikasi {DEFAULT_TREND_WEIGHTS.publicationPotential}% · Waktu/Biaya {DEFAULT_TREND_WEIGHTS.timeCost}%
            </span>
          </div>

          <PrimaryButton type="button" onClick={runScan} disabled={busy}>
            {busy ? "Memindai GitHub, HN, OpenAlex & arXiv..." : "Pindai Peluang Mingguan"}
          </PrimaryButton>
        </div>

        <p className="text-[11px] text-[var(--fg-muted)]">
          Privasi terjaga: kueri keluar hanya memakai kata kunci bidang publik. Peringatan kemiripan dihitung
          secara lokal terhadap portofolio Anda tanpa mengirim naskah ke layanan eksternal.
        </p>
      </Panel>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "radar"
              ? "border-[var(--fg)] text-[var(--fg)]"
              : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Hasil Radar {scanResult ? `(${scanResult.opportunities.length})` : ""}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("backlog")}
          className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "backlog"
              ? "border-[var(--fg)] text-[var(--fg)]"
              : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Backlog Ide ({backlogItems.length})
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-[var(--danger-fg)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          {errorMsg}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-md border border-[var(--success-fg)] bg-[var(--success-bg)] px-4 py-3 text-xs text-[var(--success-fg)]"
        >
          {notice}
        </div>
      )}

      {activeTab === "radar" ? (
        !scanResult ? (
          <StateBlock
            state="empty"
            title="Siap memindai tren riset lintas bidang"
            description="Pilih satu atau beberapa bidang (atau biarkan semua 8 bidang), lalu klik 'Pindai Peluang Mingguan'. Sistem akan mengambil sinyal publik dari GitHub dan Hacker News, lalu mencocokkannya dengan publikasi OpenAlex dan arXiv."
          />
        ) : (
          <div className="space-y-4">
            {/* Source Health Summary */}
            <Panel className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium text-[var(--fg)]">Status Sumber Publik:</span>
                  <span>
                    GitHub: <strong>{scanResult.sources.github.status}</strong> ({scanResult.sources.github.count})
                  </span>
                  <span>
                    Hacker News: <strong>{scanResult.sources.hackerNews.status}</strong> ({scanResult.sources.hackerNews.count})
                  </span>
                  <span>
                    OpenAlex: <strong>{scanResult.sources.openAlex.status}</strong> ({scanResult.sources.openAlex.count} rujukan)
                  </span>
                  <span>
                    arXiv: <strong>{scanResult.sources.arxiv.status}</strong> ({scanResult.sources.arxiv.count} preprint)
                  </span>
                </div>
                <span className="text-[var(--fg-muted)]">
                  Dipindai: {new Date(scanResult.fetchedAt).toLocaleString("id-ID")}
                </span>
              </div>
              {scanResult.sources.github.note && (
                <p className="mt-2 text-[11px] text-[var(--fg-muted)]">
                  Catatan GitHub: {scanResult.sources.github.note}
                </p>
              )}
            </Panel>

            {scanResult.opportunities.length === 0 ? (
              <StateBlock
                state="empty"
                title="Belum cukup bukti tren publik pada filter ini"
                description="Coba perlebar rentang waktu atau pilih bidang lain. Radar tidak mengarang peluang jika bukti sumber publik belum mencukupi."
              />
            ) : (
              <div className="space-y-4">
                {scanResult.opportunities.map((opp, idx) => {
                  const isSaved = savedKeys.has(opp.id);
                  return (
                    <Panel key={opp.id} className="p-5 space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono-code font-semibold text-[var(--fg-muted)]">
                              #{idx + 1}
                            </span>
                            <StatusBadge label={opp.domainLabel} tone="accent" />
                            <StatusBadge label={opp.primarySource.name} tone="neutral" />
                            <span className="text-[var(--fg-muted)]">
                              {opp.primarySource.publishedAt}
                            </span>
                          </div>
                          <h2 className="text-base font-semibold text-[var(--fg)]">
                            <a
                              href={opp.primarySource.url}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline"
                            >
                              {opp.title}
                            </a>
                          </h2>
                          <p className="text-xs text-[var(--fg-muted)]">
                            Bukti pertumbuhan/diskusi: <strong>{opp.primarySource.growthEvidence}</strong>
                            {opp.primarySource.discussionUrl && (
                              <>
                                {" · "}
                                <a
                                  href={opp.primarySource.discussionUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  Diskusi HN
                                </a>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-xl font-bold text-[var(--fg)]">
                              {opp.totalScore}
                              <span className="text-xs font-normal text-[var(--fg-muted)]">/100</span>
                            </div>
                            <div className="text-[11px] text-[var(--fg-muted)]">Skor Peluang</div>
                          </div>
                          <SecondaryButton
                            type="button"
                            disabled={savingId === opp.id}
                            onClick={() => saveToBacklog(opp)}
                          >
                            {savingId === opp.id
                              ? "Menyimpan..."
                              : isSaved
                                ? "Tersimpan di Backlog"
                                : "Simpan ke Backlog"}
                          </SecondaryButton>
                        </div>
                      </div>

                      {/* Popularity vs Hypothesized Research Gap */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-1">
                          <div className="font-semibold text-[var(--fg)]">
                            Sinyal Popularitas (Praktisi / Komunitas)
                          </div>
                          <p className="text-[var(--fg-muted)]">
                            {opp.popularityVsGap.popularitySummary}
                          </p>
                        </div>
                        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-1">
                          <div className="font-semibold text-[var(--fg)]">
                            Dugaan Celah Riset (Bukan Klaim Final)
                          </div>
                          <p className="text-[var(--fg-muted)]">
                            {opp.popularityVsGap.researchGapHypothesis}
                          </p>
                          <p className="text-[11px] italic text-[var(--fg-muted)]">
                            {opp.popularityVsGap.verificationCaveat}
                          </p>
                        </div>
                      </div>

                      {/* Structured Research Opportunity Details */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Pertanyaan Riset: </span>
                          <span className="text-[var(--fg-muted)]">{opp.researchQuestion}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Metode Usulan: </span>
                          <span className="text-[var(--fg-muted)]">{opp.proposedMethod}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Kebutuhan Data: </span>
                          <span className="text-[var(--fg-muted)]">{opp.dataRequirements}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Pembanding (Baseline): </span>
                          <span className="text-[var(--fg-muted)]">{opp.baselines.join("; ")}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Kelayakan: </span>
                          <span className="text-[var(--fg-muted)]">
                            Waktu: {opp.feasibility.time} · Biaya: {opp.feasibility.cost} · Komputasi:{" "}
                            {opp.feasibility.compute}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--fg)]">Potensi Publikasi: </span>
                          <span className="text-[var(--fg-muted)]">{opp.publicationPotential}</span>
                        </div>
                      </div>

                      {/* Academic Cross-check */}
                      <div className="text-xs border-t border-[var(--border-subtle)] pt-3 space-y-1.5">
                        <div className="font-medium text-[var(--fg)]">
                          Cocokkan Publikasi: OpenAlex ({opp.academicCrossCheck.openAlexCount}) · arXiv (
                          {opp.academicCrossCheck.arxivCount})
                        </div>
                        {opp.academicCrossCheck.recentPapers.length > 0 ? (
                          <ul className="space-y-1 text-[var(--fg-muted)]">
                            {opp.academicCrossCheck.recentPapers.map((p, pi) => (
                              <li key={`${opp.id}-p-${pi}`}>
                                [{p.source}, {p.publishedAt}]{" "}
                                <a
                                  href={p.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline hover:text-[var(--fg)]"
                                >
                                  {p.title}
                                </a>{" "}
                                ({p.venue})
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[var(--fg-muted)]">
                            Belum ada publikasi terbaru yang cocok langsung pada kueri otomatis ini.
                          </p>
                        )}
                      </div>

                      {/* Score Breakdown & Local Similarity Warning */}
                      <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--fg-muted)]">
                          <span>Kebaruan (25%): <strong>{opp.scores.novelty}</strong></span>
                          <span>Relevansi (20%): <strong>{opp.scores.fieldRelevance}</strong></span>
                          <span>Data (15%): <strong>{opp.scores.dataAvailability}</strong></span>
                          <span>Eksperimen (15%): <strong>{opp.scores.experimentalFeasibility}</strong></span>
                          <span>Publikasi (15%): <strong>{opp.scores.publicationPotential}</strong></span>
                          <span>Waktu/Biaya (10%): <strong>{opp.scores.timeCost}</strong></span>
                        </div>
                        <div
                          className={`rounded border px-3 py-2 text-xs ${
                            SIMILARITY_STYLE[opp.similarityWarning.level] || SIMILARITY_STYLE.none
                          }`}
                        >
                          <strong>Peringatan Kemiripan (Lokal):</strong> {opp.similarityWarning.note}
                        </div>
                      </div>
                    </Panel>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-[var(--fg-muted)]">
            Ide yang disimpan di backlog hanya dicatat di sini dan <strong>tidak otomatis membuat proyek</strong> di
            daftar Research Projects.
          </p>
          {backlogItems.length === 0 ? (
            <StateBlock
              state="empty"
              title="Backlog ide masih kosong"
              description="Jalankan pemindaian pada tab Hasil Radar lalu klik 'Simpan ke Backlog' pada peluang yang ingin Anda tinjau lagi nanti."
            />
          ) : (
            backlogItems.map((item) => (
              <Panel key={item.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusBadge label={item.domain_label} tone="accent" />
                    <StatusBadge
                      label={item.status}
                      tone={item.status === "Shortlisted" ? "success" : "neutral"}
                    />
                    <span className="text-[var(--fg-muted)]">
                      {item.source_name} · {item.published_at} · Skor {item.total_score}/100
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--fg)]">
                    <a href={item.source_url} target="_blank" rel="noreferrer" className="hover:underline">
                      {item.title}
                    </a>
                  </h3>
                  {item.opportunity?.researchQuestion && (
                    <p className="text-xs text-[var(--fg-muted)]">{item.opportunity.researchQuestion}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SecondaryButton
                    type="button"
                    onClick={() =>
                      updateBacklogStatus(
                        item.id,
                        item.status === "Shortlisted" ? "Saved" : "Shortlisted"
                      )
                    }
                  >
                    {item.status === "Shortlisted" ? "Batalkan Shortlist" : "Shortlist"}
                  </SecondaryButton>
                  <SecondaryButton type="button" onClick={() => deleteBacklogItem(item.id)}>
                    Hapus
                  </SecondaryButton>
                </div>
              </Panel>
            ))
          )}
        </div>
      )}
    </div>
  );
}
