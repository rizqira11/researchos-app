"use client";

import { t } from "@/lib/i18n";
import React from "react";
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
import { Panel, StateBlock } from "@/components/ui/primitives";

interface AnalyticsResponse {
  overview: {
    annualSeries: Array<{ year: string; published: number; submitted: number }>;
    projectDistribution: Array<{ status: string; count: number }>;
    manuscriptDistribution: Array<{ status: string; count: number }>;
  };
  domainDistribution: Array<{ domain: string; count: number }>;
  quartileDistribution: Array<{ quartile: string; count: number }>;
  counts: {
    projects: number;
    manuscripts: number;
    submissions: number;
    journals: number;
    works: number;
    datasets: number;
    experiments: number;
    tasksDone: number;
    tasksOpen: number;
  };
}

export default function AnalyticsPage() {
  const { data, isLoading, isError, refetch } = useQuery<AnalyticsResponse>({
    queryKey: ["analytics"],
    queryFn: () => fetch("/api/analytics").then((r) => r.json()),
  });

  if (isLoading) {
    return (
      <StateBlock state="loading" title="Loading analytics" description="Computing productivity and publication distributions." />
    );
  }
  if (isError || !data) {
    return (
      <StateBlock state="error" title="Analytics unavailable" description="Could not aggregate workspace metrics." onRetry={() => refetch()} />
    );
  }

  const { counts, overview, domainDistribution, quartileDistribution } = data;

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          Research Productivity Analytics
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Every figure below is computed directly from stored workspace records.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Panel className="p-4">
          <p className="text-xs text-[var(--fg-muted)]">Tasks Completed vs Open</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
            {counts.tasksDone} / {counts.tasksOpen + counts.tasksDone}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-[var(--fg-muted)]">Datasets & Experiments</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
            {counts.datasets} ds · {counts.experiments} exp
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-[var(--fg-muted)]">Tracked Journals</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
            {counts.journals}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-[var(--fg-muted)]">IP & Works Registered</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--fg)]">
            {counts.works}
          </p>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="p-5">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            How are projects distributed across research domains?
          </h2>
          {domainDistribution.length === 0 ? (
            <div className="mt-4">
              <StateBlock state="empty" title="No domain data yet" description="Add projects to visualize domain focus." />
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={domainDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis type="number" allowDecimals={false} stroke="var(--fg-muted)" fontSize={12} />
                  <YAxis type="category" dataKey="domain" width={130} stroke="var(--fg-muted)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--solid)",
                      borderColor: "var(--border)",
                      color: "var(--fg)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name={t("Projects")} fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Which target quartiles hold your current manuscripts?
          </h2>
          {quartileDistribution.length === 0 ? (
            <div className="mt-4">
              <StateBlock state="empty" title="No manuscript quartiles yet" description="Assign target journals to manuscripts to view quartile distribution." />
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quartileDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="quartile" tickFormatter={(label: string) => t(label)} stroke="var(--fg-muted)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--fg-muted)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--solid)",
                      borderColor: "var(--border)",
                      color: "var(--fg)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name={t("Manuscripts")} fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-[var(--fg)]">
          Where does each manuscript sit in the publication lifecycle?
        </h2>
        {overview.manuscriptDistribution.length === 0 ? (
          <div className="mt-4">
            <StateBlock state="empty" title="No manuscripts recorded" description="Create manuscripts to track lifecycle bottlenecks." />
          </div>
        ) : (
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.manuscriptDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="status" tickFormatter={(status: string) => t(status)} stroke="var(--fg-muted)" fontSize={12} />
                <YAxis allowDecimals={false} stroke="var(--fg-muted)" fontSize={12} />
                <Tooltip
                  labelFormatter={(status) => t(String(status))}
                  contentStyle={{
                    backgroundColor: "var(--solid)",
                    borderColor: "var(--border)",
                    color: "var(--fg)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name={t("Manuscripts")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
    </div>
  );
}
