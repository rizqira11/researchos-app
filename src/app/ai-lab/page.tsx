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
} from "@/components/ui/primitives";
import type { AiMode } from "@/lib/ai/engine";
import type { Manuscript, ResearchDocument, ResearchProject } from "@/lib/types";

interface ConversationSummary {
  id: string;
  title: string;
  context_type: string;
  created_at: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: {
    provider?: string;
    model?: string;
    groundedSources?: string[];
    disclaimer?: string;
  };
}

const MODES: Array<{ id: AiMode; label: string; description: string }> = [
  {
    id: "assistant",
    label: "Research Strategist",
    description: "Prioritize submissions, deadlines, and next research actions.",
  },
  {
    id: "idea_generator",
    label: "Research Idea Generator",
    description: "Draft structured title, gap, novelty, and experiments.",
  },
  {
    id: "gap_analyzer",
    label: "Research Gap Analyzer",
    description: "Separate verified workspace findings from testable hypotheses.",
  },
  {
    id: "manuscript_reviewer",
    label: "Manuscript Reviewer",
    description: "Audit manuscript completeness, structure, and open comments.",
  },
  {
    id: "writing_assistant",
    label: "Academic Writing Assistant",
    description: "Improve academic clarity while preserving original claims.",
  },
];

const SAVED_PROMPTS = [
  "Which manuscript should I prioritize for submission this month?",
  "Find research gaps and methodological limitations in my active projects.",
  "Evaluate my current manuscript for submission readiness.",
  "Propose a follow-up research idea building on my existing datasets.",
];

export default function AiResearchLabPage() {
  const queryClient = useQueryClient();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [mode, setMode] = useState<AiMode>("assistant");
  const [projectId, setProjectId] = useState("");
  const [manuscriptId, setManuscriptId] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: convData, isLoading, isError, refetch } = useQuery<{
    conversations: ConversationSummary[];
    activeId: string | null;
    messages: ChatMessage[];
  }>({
    queryKey: ["ai-conversations", activeConvId],
    queryFn: async () => {
      const q = activeConvId ? `?id=${encodeURIComponent(activeConvId)}` : "";
      const res = await fetch(`/api/ai/conversations${q}`);
      if (!res.ok) throw new Error("Failed to load conversations");
      return res.json();
    },
  });

  const { data: projData } = useQuery<{ projects: ResearchProject[] }>({
    queryKey: ["projects"],
    queryFn: () => fetch("/api/projects").then((r) => r.json()),
  });
  const { data: msData } = useQuery<{ manuscripts: Manuscript[] }>({
    queryKey: ["manuscripts"],
    queryFn: () => fetch("/api/manuscripts").then((r) => r.json()),
  });
  const { data: docData } = useQuery<{ documents: ResearchDocument[] }>({
    queryKey: ["documents"],
    queryFn: () => fetch("/api/documents").then((r) => r.json()),
  });

  const conversations = convData?.conversations || [];
  const messages = convData?.messages || [];
  const projects = projData?.projects || [];
  const manuscripts = msData?.manuscripts || [];
  const documents = docData?.documents || [];

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId,
          mode,
          prompt: prompt.trim(),
          projectId: projectId || null,
          manuscriptId: manuscriptId || null,
          documentId: documentId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "AI request failed");
      setPrompt("");
      setActiveConvId(json.conversationId);
      await queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to run assistant");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
          AI Research Lab
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Data-grounded research assistant connected to your projects, manuscripts, documents, and submission deadlines. Never invents DOIs or experimental metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left rail: Modes, Context Selector, Conversation History */}
        <div className="lg:col-span-4 space-y-4">
          <Panel className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--fg)]">Assistant Mode</h2>
            <div className="space-y-1.5" role="radiogroup" aria-label="AI Assistant Mode">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  onClick={() => setMode(m.id)}
                  className={`w-full text-left rounded-md border p-2.5 text-xs transition-colors ${
                    mode === m.id
                      ? "border-[var(--accent-text)] bg-[var(--accent-soft)] text-[var(--fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <p className="font-semibold text-[var(--fg)]">{m.label}</p>
                  <p className="mt-0.5">{m.description}</p>
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--fg)]">Research Context</h2>
            <Field id="ai-proj" label="Focus project">
              <select
                id="ai-proj"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={inputClassName}
              >
                <option value="">All workspace projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_code}: {p.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="ai-ms" label="Focus manuscript">
              <select
                id="ai-ms"
                value={manuscriptId}
                onChange={(e) => setManuscriptId(e.target.value)}
                className={inputClassName}
              >
                <option value="">All manuscripts</option>
                {manuscripts.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="ai-doc" label="Attached document">
              <select
                id="ai-doc"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className={inputClassName}
              >
                <option value="">None</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.document_name}
                  </option>
                ))}
              </select>
            </Field>
          </Panel>

          <Panel className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--fg)]">Conversations</h2>
              <button
                type="button"
                onClick={() => setActiveConvId("new")}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                New thread
              </button>
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No saved threads yet.</p>
            ) : (
              <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setActiveConvId(c.id)}
                      className={`w-full text-left rounded px-2.5 py-2 text-xs truncate ${
                        (activeConvId || convData?.activeId) === c.id
                          ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                          : "text-[var(--fg-muted)] hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      {c.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        {/* Main chat panel */}
        <Panel className="lg:col-span-8 p-5 flex flex-col justify-between gap-4 min-h-[540px]">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {SAVED_PROMPTS.map((sp) => (
                <SecondaryButton
                  key={sp}
                  type="button"
                  onClick={() => setPrompt(sp)}
                  className="text-xs"
                >
                  {sp}
                </SecondaryButton>
              ))}
            </div>

            {isLoading ? (
              <StateBlock
                state="loading"
                title="Loading conversation"
                description="Fetching previous messages."
              />
            ) : isError ? (
              <StateBlock
                state="error"
                title="Could not load conversations"
                description="Retry loading conversation history."
                onRetry={() => refetch()}
              />
            ) : activeConvId === "new" || messages.length === 0 ? (
              <StateBlock
                state="empty"
                title="Start a grounded research query"
                description="Select an assistant mode on the left, optionally pick a project or manuscript, and submit your prompt below."
              />
            ) : (
              <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-4 text-sm ${
                      msg.role === "user"
                        ? "border-[var(--border)] bg-[var(--surface-2)] ml-6"
                        : "border-[var(--border-subtle)] bg-[var(--bg)] mr-2"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-[var(--fg)]">
                        {msg.role === "user" ? "You" : "ResearchOS Assistant"}
                      </span>
                      {msg.metadata?.provider && (
                        <StatusBadge
                          label={
                            msg.metadata.provider === "openai"
                              ? `OpenAI (${msg.metadata.model})`
                              : "Local Grounded Engine"
                          }
                        />
                      )}
                    </div>
                    <div className="whitespace-pre-wrap text-[var(--fg)]">{msg.content}</div>
                    {msg.metadata?.groundedSources && msg.metadata.groundedSources.length > 0 && (
                      <p className="mt-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--fg-muted)]">
                        Context used: {msg.metadata.groundedSources.join(" | ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <Field id="ai-prompt" label="Ask ResearchOS">
              <textarea
                id="ai-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about research gaps, submission priority, manuscript quality, or follow-up experiments..."
                className={inputClassName}
              />
            </Field>
            {errorMsg && (
              <p role="alert" className="text-xs text-[var(--danger-fg)]">
                {errorMsg}
              </p>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--fg-muted)]">
                AI never modifies records or submits manuscripts without your confirmation.
              </span>
              <PrimaryButton type="submit" disabled={busy || !prompt.trim()}>
                {busy ? "Analyzing..." : "Run analysis"}
              </PrimaryButton>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
