"use client";

import { getLang, t } from "@/lib/i18n";
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DemoBadge,
  Panel,
  StateBlock,
  StatusBadge,
  statusTone,
} from "@/components/ui/primitives";
import {
  AnalyticsIcon,
  ChevronIcon,
  JournalIcon,
  ManuscriptIcon,
  ResearchIcon,
  RoadmapIcon,
  WorksIcon,
} from "@/components/ui/icons";
import { daysUntil, formatDate } from "@/lib/utils";
import type { DailyMissionTask } from "@/lib/db/queries";
import type {
  Manuscript,
  NotificationItem,
  ResearchProject,
  RoadmapMilestone,
} from "@/lib/types";

interface OverviewResponse {
  demoActive: boolean;
  kpis: {
    totalProjects: number;
    activeProjects: number;
    totalManuscripts: number;
    publishedPapers: number;
    underReview: number;
    inRevision: number;
    totalCitations: number;
    hIndex: number;
    totalWorks: number;
    totalOutputs: number;
    submissionsThisYear: number;
    acceptedPapers: number;
    rejectedPapers: number;
  };
  annualSeries: Array<{ year: string; published: number; submitted: number }>;
  projectDistribution: Array<{ status: string; count: number }>;
  manuscriptDistribution: Array<{ status: string; count: number }>;
  deadlines: Array<{
    id: string;
    label: string;
    date: string;
    kind: string;
    href: string;
  }>;
  dailyMission: DailyMissionTask[];
  recentProjects: ResearchProject[];
  recentManuscripts: Manuscript[];
  milestones: RoadmapMilestone[];
  unreadNotifications: number;
  notifications: NotificationItem[];
}

const manuscriptsWith = (status: string) => `/publications?status=${encodeURIComponent(status)}`;

export function OverviewClient() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useQuery<OverviewResponse>({
    queryKey: ["overview"],
    queryFn: async () => {
      const res = await fetch("/api/overview");
      if (!res.ok) throw new Error("Failed to load overview");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <StateBlock
        state="loading"
        title="Loading workspace overview"
        description="Aggregating active projects, manuscript pipeline, and upcoming deadlines."
      />
    );
  }

  if (isError || !data) {
    return (
      <StateBlock
        state="error"
        title="Could not load overview metrics"
        description="The workspace API did not respond as expected."
        onRetry={() => refetch()}
      />
    );
  }

  const todayLabel = new Intl.DateTimeFormat(getLang() === "id" ? "id-ID" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const { kpis } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 pt-2 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--fg-muted)]">{todayLabel}</p>
          <h1 className="mt-1">Research Control Center</h1>
          <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
            Track research progress, manuscript peer-review stages, and priority deadlines in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/ai-lab" className="glass glass-button">
            Open AI Research Lab
          </Link>
          <Link href="/publications/submissions" className="glass glass-button">
            Review Submissions
          </Link>
        </div>
      </div>

      {data.demoActive && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-xs text-[var(--fg-muted)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>
            Sample records are currently loaded (marked <strong className="text-[var(--fg)]">Sample</strong>) so you can inspect workflows immediately. No real publications or external citations are simulated.
          </span>
          <Link
            href="/settings"
            className="font-semibold text-[var(--accent-text)] hover:underline whitespace-nowrap"
          >
            Clear sample data in Settings
          </Link>
        </div>
      )}

      {/* Primary KPI row: single focal summary derived from real DB rows */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: "Active Research", value: kpis.activeProjects, note: `/ ${kpis.totalProjects}`, href: "/research", icon: ResearchIcon },
          { label: "Manuscripts", value: kpis.totalManuscripts, href: "/publications", icon: ManuscriptIcon },
          {
            label: "Review & Revision",
            value: kpis.underReview + kpis.inRevision,
            note: `(${kpis.inRevision} rev)`,
            href: manuscriptsWith("Review & Revision"),
            icon: RoadmapIcon,
          },
          { label: "Published Papers", value: kpis.publishedPapers, href: manuscriptsWith("Published"), icon: JournalIcon },
          { label: "IP & Works", value: kpis.totalWorks, href: "/works", icon: WorksIcon },
          { label: "Citations / H-Index", value: kpis.totalCitations, note: `(h=${kpis.hIndex})`, href: "/indexing", icon: AnalyticsIcon },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="kpi panel tap block rounded-lg p-4">
            <span className="flex items-center justify-between text-[var(--fg-muted)]">
              <span className="kpi-icon">
                <kpi.icon className="h-[18px] w-[18px]" />
              </span>
              <ChevronIcon className="h-3.5 w-3.5 shrink-0" rotated />
            </span>
            <span className="kpi-value mt-3 block text-3xl font-semibold tabular-nums text-[var(--fg)]">
              {kpi.value}
              {kpi.note && (
                <span className="ml-1.5 text-sm font-medium text-[var(--fg-muted)]">{kpi.note}</span>
              )}
            </span>
            <span className="mt-0.5 block text-xs font-medium text-[var(--fg-muted)]">{kpi.label}</span>
          </Link>
        ))}
      </div>

      {/* Main asymmetric workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Active Manuscript Pipeline */}
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--fg)]">
                  Manuscript Pipeline
                </h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  <Link href="/publications/submissions" className="underline underline-offset-2 hover:text-[var(--accent-text)]">
                    {kpis.submissionsThisYear} submission(s) recorded this year
                  </Link>
                  ,{" "}
                  <Link href={manuscriptsWith("Accepted & Published")} className="underline underline-offset-2 hover:text-[var(--accent-text)]">
                    {kpis.acceptedPapers} accepted or published
                  </Link>
                  ,{" "}
                  <Link href={manuscriptsWith("Rejected")} className="underline underline-offset-2 hover:text-[var(--accent-text)]">
                    {kpis.rejectedPapers} rejected
                  </Link>
                  .
                </p>
              </div>
              <Link
                href="/publications"
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                All manuscripts
              </Link>
            </div>

            {data.recentManuscripts.length === 0 ? (
              <StateBlock
                state="empty"
                title="No manuscripts recorded yet"
                description="Create your first manuscript draft to track peer-review revisions, submission checklists, and target journals."
                action={
                  <Link
                    href="/publications"
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)]"
                  >
                    Create manuscript
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.recentManuscripts.map((ms) => (
                  <div
                    key={ms.id}
                    className="tap-row relative py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/publications/${ms.id}`}
                          className="text-sm font-medium text-[var(--fg)] after:absolute after:inset-0 hover:text-[var(--accent-text)]"
                        >
                          {ms.title}
                        </Link>
                        {ms.is_demo && <DemoBadge />}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                        {ms.target_journal_name || "No target journal selected"}
                        {ms.journal_quartile ? ` (${ms.journal_quartile})` : ""}
                        {ms.manuscript_id_external ? ` · ID: ${ms.manuscript_id_external}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge
                        label={ms.manuscript_status}
                        tone={statusTone(ms.manuscript_status)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {/* Chart answering a specific question */}
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--fg)]">
                  How many manuscripts were submitted versus published each year?
                </h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  Computed directly from recorded submission dates and publication dates in your database.
                </p>
              </div>
              <Link
                href="/analytics"
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                Detailed analytics
              </Link>
            </div>

            {data.annualSeries.length === 0 ? (
              <StateBlock
                state="empty"
                title="No dated submissions or publications yet"
                description="Once you record a submission date or publication date on a manuscript, yearly output appears here."
              />
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.annualSeries}>
                    <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
                    <XAxis dataKey="year" stroke="var(--fg-muted)" fontSize={12} />
                    <YAxis allowDecimals={false} stroke="var(--fg-muted)" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--solid)",
                        borderColor: "var(--border)",
                        color: "var(--fg)",
                        borderRadius: "14px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="submitted" name={t("Submitted")} fill="var(--chart-1)" maxBarSize={72} cursor="pointer" onClick={() => router.push("/publications/submissions")} radius={[8, 8, 0, 0]} />
                    <Bar dataKey="published" name={t("Published")} fill="var(--chart-2)" maxBarSize={72} cursor="pointer" onClick={() => router.push(manuscriptsWith("Published"))} radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          {/* Active Research Projects */}
          <Panel className="p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-[var(--fg)]">
                Active Research Projects
              </h2>
              <Link
                href="/research"
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                Manage projects
              </Link>
            </div>

            {data.recentProjects.length === 0 ? (
              <StateBlock
                state="empty"
                title="No research projects created"
                description="Start by documenting your research problem, gap, and methodology in a project record."
                action={
                  <Link
                    href="/research"
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)]"
                  >
                    New research project
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.recentProjects.map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/research/${proj.id}`}
                    className="tap block rounded-md border border-[var(--border-subtle)] bg-[var(--bg)] p-3.5 hover:border-[var(--border)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-xs text-[var(--fg-muted)]">
                        {proj.project_code}
                      </span>
                      <StatusBadge label={proj.status} tone={statusTone(proj.status)} />
                    </div>
                    <p className="mt-2 text-sm font-medium text-[var(--fg)] line-clamp-2">
                      {proj.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--fg-muted)]">
                      <span>{proj.domain}</span>
                      {proj.is_demo && <DemoBadge />}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        </div>

        {/* Right rail: Today's Mission, Deadlines, Roadmap */}
        <div className="lg:col-span-4 space-y-6">
          <Panel className="p-5">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Today&apos;s Research Mission
            </h2>
            <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
              Up to three priority actions derived from open revisions, deadlines, and tasks.
            </p>

            {data.dailyMission.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--fg-muted)]">
                No urgent tasks or pending revisions found. Add a project or task to populate daily priorities.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {data.dailyMission.map((item, idx) => (
                  <li
                    key={item.id}
                    className="tap relative rounded-md border border-[var(--border-subtle)] bg-[var(--bg)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono-code text-xs font-semibold text-[var(--accent-text)]">
                        0{idx + 1}
                      </span>
                      <StatusBadge label={item.priority} tone={statusTone(item.priority)} />
                    </div>
                    <Link
                      href={item.href}
                      className="mt-1.5 block text-sm font-medium text-[var(--fg)] after:absolute after:inset-0 hover:text-[var(--accent-text)]"
                    >
                      {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--fg-muted)]">{item.reason}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[var(--fg)]">
                Upcoming Deadlines
              </h2>
              <Link
                href="/roadmap"
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                Roadmap
              </Link>
            </div>
            {data.deadlines.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">
                No upcoming submission, task, or milestone deadlines scheduled.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {data.deadlines.map((d) => {
                  const days = daysUntil(d.date);
                  return (
                    <li
                      key={d.id}
                      className="tap-row relative flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5 last:border-none last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={d.href}
                          className="text-xs font-medium text-[var(--fg)] after:absolute after:inset-0 hover:text-[var(--accent-text)]"
                        >
                          {d.label}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">
                          {d.kind} · {formatDate(d.date)}
                        </p>
                      </div>
                      {days !== null && (
                        <span className="shrink-0 font-mono-code text-[11px] text-[var(--fg-muted)]">
                          {days < 0 ? `${Math.abs(days)}d late` : `${days}d`}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Quarterly Milestones
            </h2>
            {data.milestones.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--fg-muted)]">
                No roadmap milestones defined yet.{" "}
                <Link href="/roadmap" className="font-medium text-[var(--accent-text)] hover:underline">
                  Open roadmap
                </Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.milestones.map((m) => (
                  <li
                    key={m.id}
                    className="tap-row relative flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-code font-semibold text-[var(--accent-text)] mr-1.5">
                        {m.quarter}
                      </span>
                      <Link href="/roadmap" className="text-[var(--fg)] after:absolute after:inset-0 hover:text-[var(--accent-text)]">
                        {m.title}
                      </Link>
                    </div>
                    <StatusBadge label={m.status} tone={statusTone(m.status)} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
