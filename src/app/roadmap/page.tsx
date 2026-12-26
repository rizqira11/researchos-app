"use client";

import React, { useState } from "react";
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
  ResearchGoal,
  ResearchProject,
  ResearchTask,
  RoadmapMilestone,
} from "@/lib/types";
import { formatDate } from "@/lib/utils";

type RoadmapView = "quarterly" | "gantt" | "tasks" | "calendar";

interface SuggestedMilestone {
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  project_id: string | null;
  title: string;
  description: string;
  expected_output: string;
  start_date: string;
  due_date: string;
  status: "Planned";
}

export default function RoadmapPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<RoadmapView>("quarterly");
  const [addMsOpen, setAddMsOpen] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  const [msQuarter, setMsQuarter] = useState<"Q1" | "Q2" | "Q3" | "Q4">("Q1");
  const [msTitle, setMsTitle] = useState("");
  const [msOutput, setMsOutput] = useState("");
  const [msStart, setMsStart] = useState("2027-01-01");
  const [msDue, setMsDue] = useState("2027-03-31");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [taskDue, setTaskDue] = useState("");

  // AI Roadmap preview state (requires user confirmation before saving)
  const [aiDraft, setAiDraft] = useState<SuggestedMilestone[] | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<{
    goals: ResearchGoal[];
    milestones: RoadmapMilestone[];
    tasks: ResearchTask[];
  }>({
    queryKey: ["roadmap"],
    queryFn: () => fetch("/api/roadmap").then((r) => r.json()),
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });

  const goals = data?.goals || [];
  const milestones = data?.milestones || [];
  const tasks = data?.tasks || [];
  const projects = projData?.projects || [];

  async function generateRoadmapPreview() {
    setAiBusy(true);
    try {
      const res = await fetch("/api/roadmap/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: 2027 }),
      });
      const json = await res.json();
      setAiDraft(json.suggestions || []);
    } finally {
      setAiBusy(false);
    }
  }

  async function confirmSaveRoadmap() {
    if (!aiDraft || aiDraft.length === 0) return;
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bulk_milestones", items: aiDraft }),
    });
    setAiDraft(null);
    await queryClient.invalidateQueries({ queryKey: ["roadmap"] });
    await queryClient.invalidateQueries({ queryKey: ["overview"] });
  }

  async function createMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!msTitle.trim()) return;
    await fetch("/api/roadmap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quarter: msQuarter,
        title: msTitle.trim(),
        expected_output: msOutput.trim(),
        start_date: msStart || null,
        due_date: msDue || null,
      }),
    });
    setMsTitle("");
    setMsOutput("");
    setAddMsOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["roadmap"] });
    await queryClient.invalidateQueries({ queryKey: ["overview"] });
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: taskTitle.trim(),
        priority: taskPriority,
        due_date: taskDue || null,
      }),
    });
    setTaskTitle("");
    setTaskDue("");
    setAddTaskOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["roadmap"] });
    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    await queryClient.invalidateQueries({ queryKey: ["overview"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
            Research Roadmap & Planning
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Align annual goals, quarterly milestones, Gantt timelines, and weekly tasks.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton type="button" onClick={generateRoadmapPreview} disabled={aiBusy}>
            {aiBusy ? "Generating..." : "Generate My Research Roadmap"}
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setAddTaskOpen(true)}>
            <PlusIcon />
            <span>Add task</span>
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => setAddMsOpen(true)}>
            <PlusIcon />
            <span>Add milestone</span>
          </PrimaryButton>
        </div>
      </div>

      {/* Confirmation Banner for AI-generated roadmap */}
      {aiDraft && (
        <Panel className="p-5 border-[var(--accent-text)] bg-[var(--accent-soft)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--fg)]">
                Proposed 2027 Roadmap Draft (Confirm Before Saving)
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Generated from your {projects.length} project(s). Nothing is saved until you confirm.
              </p>
            </div>
            <div className="flex gap-2">
              <SecondaryButton type="button" onClick={() => setAiDraft(null)}>
                Discard
              </SecondaryButton>
              <PrimaryButton type="button" onClick={confirmSaveRoadmap}>
                Confirm and save milestones
              </PrimaryButton>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {aiDraft.map((item) => (
              <div
                key={item.quarter}
                className="rounded border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-1"
              >
                <p className="font-mono-code font-semibold text-[var(--accent-text)]">
                  {item.quarter} · {item.start_date} to {item.due_date}
                </p>
                <p className="font-semibold text-[var(--fg)]">{item.title}</p>
                <p className="text-[var(--fg-muted)]">{item.expected_output}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Annual Goals */}
      {goals.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => (
            <Panel key={g.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--accent-text)]">
                  {g.pillar || g.goal_type}
                </span>
                <div className="flex items-center gap-1.5">
                  {g.is_demo && <DemoBadge />}
                  <StatusBadge label={g.status} tone={statusTone(g.status)} />
                </div>
              </div>
              <p className="text-sm font-semibold text-[var(--fg)]">{g.title}</p>
              <p className="text-xs text-[var(--fg-muted)]">
                Progress: {g.current_value} / {g.target_value} · Target: {formatDate(g.target_date)}
              </p>
            </Panel>
          ))}
        </div>
      )}

      {/* View Switcher */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Roadmap views">
        {(
          [
            { id: "quarterly", label: "Quarterly Plan" },
            { id: "gantt", label: "Gantt Timeline" },
            { id: "tasks", label: `Weekly Tasks (${tasks.length})` },
            { id: "calendar", label: "Deadline Calendar" },
          ] as const
        ).map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={`min-h-[44px] sm:min-h-[36px] rounded-md px-3.5 text-xs font-medium ${
              view === v.id
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <StateBlock state="loading" title="Loading roadmap" description="Fetching goals, milestones, and tasks." />
      ) : isError ? (
        <StateBlock state="error" title="Roadmap unavailable" description="Retry loading roadmap." onRetry={() => refetch()} />
      ) : view === "quarterly" ? (
        milestones.length === 0 ? (
          <StateBlock
            state="empty"
            title="No milestones scheduled"
            description="Add a milestone manually or click Generate My Research Roadmap."
            action={<PrimaryButton type="button" onClick={() => setAddMsOpen(true)}>Add milestone</PrimaryButton>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => {
              const items = milestones.filter((m) => m.quarter === q);
              return (
                <Panel key={q} className="p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <h2 className="font-mono-code text-sm font-bold text-[var(--fg)]">{q}</h2>
                    <span className="text-xs text-[var(--fg-muted)]">{items.length} item(s)</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-[var(--fg-muted)]">No milestones in {q}.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {items.map((m) => (
                        <li
                          key={m.id}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge label={m.status} tone={statusTone(m.status)} />
                            {m.is_demo && <DemoBadge />}
                          </div>
                          <p className="font-semibold text-[var(--fg)]">{m.title}</p>
                          <p className="text-[var(--fg-muted)]">
                            Output: {m.expected_output || "Unspecified"}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="font-mono-code text-[11px] text-[var(--fg-muted)]">
                              Due {formatDate(m.due_date)}
                            </span>
                            <select
                              aria-label={`Status for ${m.title}`}
                              value={m.status}
                              onChange={async (e) => {
                                await fetch(`/api/roadmap/${m.id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ status: e.target.value }),
                                });
                                queryClient.invalidateQueries({ queryKey: ["roadmap"] });
                              }}
                              className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px]"
                            >
                              <option value="Planned">Planned</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              );
            })}
          </div>
        )
      ) : view === "gantt" ? (
        <Panel className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">
            Quarterly Gantt Distribution
          </h2>
          {milestones.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No milestones to chart.</p>
          ) : (
            <div className="space-y-3">
              {milestones.map((m) => {
                const startCol = { Q1: 0, Q2: 25, Q3: 50, Q4: 75 }[m.quarter];
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--fg)]">{m.title}</span>
                      <span className="font-mono-code text-[var(--fg-muted)]">
                        {m.quarter} · {formatDate(m.due_date)}
                      </span>
                    </div>
                    <div className="h-5 w-full rounded bg-[var(--surface-2)] relative overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 rounded bg-[var(--accent)] text-[10px] font-medium text-[var(--accent-fg)] flex items-center px-2"
                        style={{ left: `${startCol}%`, width: "25%" }}
                      >
                        {m.quarter}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      ) : view === "tasks" ? (
        <Panel className="p-5">
          {tasks.length === 0 ? (
            <StateBlock
              state="empty"
              title="No tasks created"
              description="Add weekly research tasks to drive Today's Research Mission."
              action={<PrimaryButton type="button" onClick={() => setAddTaskOpen(true)}>Add task</PrimaryButton>}
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {tasks.map((t) => (
                <li key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--fg)]">{t.title}</span>
                      {t.is_demo && <DemoBadge />}
                    </div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Priority: {t.priority} · Due: {formatDate(t.due_date)}
                    </p>
                  </div>
                  <select
                    aria-label={`Task status for ${t.title}`}
                    value={t.status}
                    onChange={async (e) => {
                      await fetch(`/api/tasks/${t.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      queryClient.invalidateQueries({ queryKey: ["roadmap"] });
                      queryClient.invalidateQueries({ queryKey: ["overview"] });
                    }}
                    className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)]"
                  >
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : (
        <Panel className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">Chronological Schedule</h2>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {milestones
              .map((m) => ({
                id: m.id,
                date: m.due_date || "Unscheduled",
                title: `${m.quarter}: ${m.title}`,
                status: String(m.status),
              }))
              .concat(
                tasks.map((t) => ({
                  id: t.id,
                  date: t.due_date || "Unscheduled",
                  title: `Task: ${t.title}`,
                  status: String(t.status),
                }))
              )
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((entry) => (
                <li key={entry.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono-code font-semibold text-[var(--accent-text)] mr-2">
                      {formatDate(entry.date)}
                    </span>
                    <span className="text-[var(--fg)]">{entry.title}</span>
                  </div>
                  <StatusBadge label={entry.status} tone={statusTone(entry.status)} />
                </li>
              ))}
          </ul>
        </Panel>
      )}

      <Modal open={addMsOpen} onClose={() => setAddMsOpen(false)} title="Add Roadmap Milestone">
        <form onSubmit={createMilestone} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="ms-q" label="Quarter">
              <select id="ms-q" value={msQuarter} onChange={(e) => setMsQuarter(e.target.value as typeof msQuarter)} className={inputClassName}>
                <option value="Q1">Q1</option>
                <option value="Q2">Q2</option>
                <option value="Q3">Q3</option>
                <option value="Q4">Q4</option>
              </select>
            </Field>
            <Field id="ms-due" label="Due date">
              <input id="ms-due" type="date" value={msDue} onChange={(e) => setMsDue(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <Field id="ms-title" label="Milestone title">
            <input id="ms-title" type="text" required value={msTitle} onChange={(e) => setMsTitle(e.target.value)} className={inputClassName} />
          </Field>
          <Field id="ms-out" label="Expected output">
            <input id="ms-out" type="text" value={msOutput} onChange={(e) => setMsOutput(e.target.value)} placeholder="e.g. Submitted Q1 manuscript" className={inputClassName} />
          </Field>
          <Field id="ms-start" label="Start date">
            <input id="ms-start" type="date" value={msStart} onChange={(e) => setMsStart(e.target.value)} className={inputClassName} />
          </Field>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setAddMsOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save milestone</PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal open={addTaskOpen} onClose={() => setAddTaskOpen(false)} title="Add Research Task">
        <form onSubmit={createTask} className="space-y-4">
          <Field id="rt-title" label="Task description">
            <input id="rt-title" type="text" required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} className={inputClassName} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id="rt-pri" label="Priority">
              <select id="rt-pri" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value as typeof taskPriority)} className={inputClassName}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </Field>
            <Field id="rt-due" label="Due date">
              <input id="rt-due" type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className={inputClassName} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setAddTaskOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save task</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
