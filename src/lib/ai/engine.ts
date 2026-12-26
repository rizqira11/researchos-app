import OpenAI from "openai";
import {
  listDatasets,
  listDocuments,
  listExperiments,
  listGoals,
  listJournals,
  listManuscripts,
  listProjects,
  listSubmissions,
  listTasks,
  listWorks,
} from "../db/queries";

export type AiMode =
  | "assistant"
  | "idea_generator"
  | "gap_analyzer"
  | "manuscript_reviewer"
  | "strategist"
  | "writing_assistant";

export interface AiRequestInput {
  mode: AiMode;
  prompt: string;
  projectId?: string | null;
  manuscriptId?: string | null;
  documentId?: string | null;
  constraints?: string;
}

export interface AiResponsePayload {
  provider: "openai" | "local-grounded";
  model: string;
  answer: string;
  groundedSources: string[];
  disclaimer: string;
}

function buildContextSnapshot(input: AiRequestInput) {
  const projects = listProjects();
  const manuscripts = listManuscripts();
  const journals = listJournals();
  const submissions = listSubmissions();
  const tasks = listTasks();
  const datasets = listDatasets();
  const experiments = listExperiments();
  const works = listWorks();
  const documents = listDocuments();
  const goals = listGoals();

  const focusedProject = input.projectId
    ? projects.find((p) => p.id === input.projectId)
    : null;
  const focusedManuscript = input.manuscriptId
    ? manuscripts.find((m) => m.id === input.manuscriptId)
    : null;
  const focusedDoc = input.documentId
    ? documents.find((d) => d.id === input.documentId)
    : null;

  const sources: string[] = [];
  if (focusedProject) sources.push(`Project ${focusedProject.project_code}: ${focusedProject.title}`);
  if (focusedManuscript) sources.push(`Manuscript: ${focusedManuscript.title}`);
  if (focusedDoc) sources.push(`Document: ${focusedDoc.document_name}`);
  if (sources.length === 0) {
    sources.push(
      `Workspace snapshot (${projects.length} projects, ${manuscripts.length} manuscripts, ${journals.length} journals, ${submissions.length} submissions)`
    );
  }

  // Simple RAG keyword scoring over documents + project abstracts
  const queryTerms = input.prompt
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 3);
  const retrievedDocs = documents
    .map((d) => {
      const hay = `${d.document_name} ${d.extracted_text}`.toLowerCase();
      const hits = queryTerms.reduce((acc, q) => acc + (hay.includes(q) ? 1 : 0), 0);
      return { doc: d, hits };
    })
    .filter((x) => x.hits > 0 || x.doc.id === input.documentId)
    .slice(0, 3)
    .map((x) => ({
      name: x.doc.document_name,
      excerpt: x.doc.extracted_text.slice(0, 600),
    }));

  return {
    sources,
    rawProjects: projects,
    rawManuscripts: manuscripts,
    contextData: {
      focusedProject,
      focusedManuscript,
      retrievedDocs,
      projects: projects.map((p) => ({
        code: p.project_code,
        title: p.title,
        status: p.status,
        domain: p.domain,
        gap: p.research_gap,
        novelty: p.novelty,
        methodology: p.methodology,
        target_journal: p.target_journal,
        target_date: p.target_date,
      })),
      manuscripts: manuscripts.map((m) => ({
        title: m.title,
        status: m.manuscript_status,
        type: m.manuscript_type,
        target_journal: m.target_journal_name,
        checklist_remaining: m.submission_checklist.filter((c) => !c.checked).length,
        open_reviewer_comments: m.reviewer_comments.filter((c) => c.status === "Open").length,
      })),
      submissions: submissions.map((s) => ({
        manuscript: s.manuscript_title,
        journal: s.journal_name,
        status: s.current_status,
        revision_deadline: s.revision_deadline,
      })),
      openTasks: tasks.filter((t) => t.status !== "Done").slice(0, 8),
      datasets: datasets.map((d) => ({ name: d.dataset_name, records: d.record_count, format: d.format })),
      experiments: experiments.map((e) => ({
        code: e.experiment_code,
        name: e.experiment_name,
        metrics: e.metrics,
        results: e.results,
      })),
      worksCount: works.length,
      goals,
    },
  };
}

function buildDeterministicResponse(
  input: AiRequestInput,
  snapshot: ReturnType<typeof buildContextSnapshot>
): string {
  const { contextData } = snapshot;

  if (input.mode === "idea_generator") {
    const projectSummary = contextData.focusedProject
      ? `Based on ${contextData.focusedProject.project_code} (${contextData.focusedProject.domain})`
      : `Based on your active domains (${Array.from(new Set(contextData.projects.map((p) => p.domain))).join(", ") || "General"})`;

    return [
      `## Research Idea Proposal (Grounded Draft)`,
      `${projectSummary} and your prompt ("${input.prompt}"):`,
      ``,
      `1. **Proposed Title:** Structured Evaluation of ${input.prompt.slice(0, 72)} under Resource-Bounded Constraints`,
      `2. **Background & Problem:** Connects directly to your existing gaps in ${contextData.projects.map((p) => p.domain).slice(0, 2).join(" and ") || "your workspace"}.`,
      `3. **Research Gap (Hypothesis to Verify):** Verify whether current baselines in your literature corpus fail when evaluated on paired latency/robustness metrics.`,
      `4. **Proposed Methodology:** Controlled ablation study using reproducible datasets (${contextData.datasets.length} registered in workspace) and quantitative error analysis.`,
      `5. **Recommended Next Experiment:** Define baseline vs. proposed configuration metrics before drafting a full manuscript.`,
      ``,
      `*Verification note: Hypotheses above are unverified suggestions requiring literature confirmation. No external citations or DOIs were generated.*`,
    ].join("\n");
  }

  if (input.mode === "gap_analyzer") {
    const proj = contextData.focusedProject || snapshot.rawProjects[0];
    return [
      `## Research Gap & Limitation Analysis`,
      proj
        ? `**Verified Workspace Context (${proj.project_code || "Project"}):**\n- Recorded Gap: ${proj.research_gap || "Not yet documented."}\n- Methodology: ${proj.methodology || "Not specified."}`
        : `No project selected yet. Add a research project or document text to analyze specific gaps.`,
      ``,
      `**Hypotheses & Unresolved Directions to Test:**`,
      `- **Dataset Limitation Check:** Confirm sample diversity, collection conditions, and hardware calibration drift in your ${contextData.datasets.length} recorded dataset(s).`,
      `- **Methodological Limitation Check:** Compare computational footprint vs. baseline accuracy across held-out stress conditions.`,
      `- **Document Excerpts Matched:** ${snapshot.contextData.retrievedDocs.length > 0 ? snapshot.contextData.retrievedDocs.map((d) => d.name).join(", ") : "None matched your query keywords."}`,
      ``,
      `*Distinction: Only items labeled "Verified Workspace Context" come from your saved records; items below are hypotheses to test.*`,
    ].join("\n");
  }

  if (input.mode === "manuscript_reviewer") {
    const ms = contextData.focusedManuscript || snapshot.rawManuscripts[0];
    if (!ms) {
      return "No manuscript is currently selected or stored in your workspace. Create a manuscript first to run a structured manuscript review.";
    }
    const abstractWords = ms.abstract.trim() ? ms.abstract.trim().split(/\s+/).length : 0;
    const unchecked = ms.submission_checklist.filter((c) => !c.checked);
    const openComments = ms.reviewer_comments.filter((c) => c.status === "Open");

    return [
      `## Manuscript Evaluation: ${ms.title}`,
      `**Current Stage:** ${ms.manuscript_status} | **Target Journal:** ${ms.target_journal_name || "Unassigned"}`,
      ``,
      `### Verified Findings from Manuscript Record`,
      `- **Abstract Length:** ${abstractWords} words (${abstractWords < 120 ? "Short; most journals expect 150 to 250 words covering problem, method, quantitative result, and conclusion" : "Within typical structured length"}).`,
      `- **Keywords:** ${ms.keywords.length} keyword(s) recorded (${ms.keywords.length < 4 ? "Consider adding 4 to 6 indexing keywords" : "Adequate"}).`,
      `- **Unresolved Reviewer Comments:** ${openComments.length} open item(s).`,
      `- **Incomplete Submission Checklist Items:** ${unchecked.length} remaining.`,
      ``,
      `### Recommended Revisions Before Submission`,
      `1. Ensure every claim in the abstract maps to a measured metric inside your Experiments log (${contextData.experiments.length} recorded experiment(s)).`,
      `2. Resolve all open checklist and reviewer comment items before advancing status.`,
      ``,
      `*Integrity guard: No experimental metrics, references, or DOIs were fabricated.*`,
    ].join("\n");
  }

  if (input.mode === "writing_assistant") {
    return [
      `## Academic Writing Assistance`,
      `Reviewed input: "${input.prompt.slice(0, 200)}${input.prompt.length > 200 ? "..." : ""}"`,
      ``,
      `- **Clarity & Register:** Use direct active voice where the research team performed an action ("We measured...", "The quantized model reduced..."), avoid promotional adjectives, and state exact measurement units.`,
      `- **Substance Preservation:** Keep all original numerical claims unchanged until verified against your Experiment records.`,
      `- **Tip for Local Mode:** Add \`OPENAI_API_KEY\` in \`.env.local\` to enable full LLM academic English paraphrasing and response-to-reviewer drafting.`,
    ].join("\n");
  }

  // Default: Strategist / General Assistant reading all manuscripts, deadlines, projects
  const revisionReady = contextData.manuscripts.filter((m) => m.status === "Revision");
  const drafting = contextData.manuscripts.filter(
    (m) => m.status === "Drafting" || m.status === "Ready to Submit"
  );
  const upcomingDeadlines = contextData.submissions.filter((s) => s.revision_deadline);

  return [
    `## Research Priority & Portfolio Assessment`,
    `Read ${contextData.projects.length} project(s), ${contextData.manuscripts.length} manuscript(s), ${contextData.submissions.length} submission(s), and ${contextData.openTasks.length} open task(s).`,
    ``,
    `### Priority Queue`,
    revisionReady.length > 0
      ? `1. **Immediate Priority (Revision):** ${revisionReady.map((m) => `"${m.title}" (${m.open_reviewer_comments} open reviewer comments)`).join("; ")}.`
      : `1. **No manuscripts currently in Revision.**`,
    drafting.length > 0
      ? `2. **Submission Pipeline:** ${drafting.map((m) => `"${m.title}" [${m.status}, ${m.checklist_remaining} checklist items left]`).join("; ")}.`
      : `2. **No drafts waiting for submission.**`,
    upcomingDeadlines.length > 0
      ? `3. **Tracked Deadlines:** ${upcomingDeadlines.map((d) => `${d.manuscript || d.journal}: due ${d.revision_deadline}`).join("; ")}.`
      : `3. **No urgent submission deadlines recorded.**`,
    ``,
    `*To enable full LLM reasoning with OpenAI Structured Outputs, set \`OPENAI_API_KEY\` in your environment. All facts above are grounded strictly in your saved ResearchOS database.*`,
  ].join("\n");
}

export async function runAiAssist(input: AiRequestInput): Promise<AiResponsePayload> {
  const snapshot = buildContextSnapshot(input);
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const useOpenAiDirect = Boolean(openaiKey && openaiKey.length > 10);
  const apiKey = useOpenAiDirect ? openaiKey : gatewayKey;
  const model =
    process.env.OPENAI_MODEL || (useOpenAiDirect ? "gpt-4o-mini" : "openai/gpt-4o-mini");

  if (apiKey && apiKey.length > 10) {
    try {
      const client = new OpenAI({
        apiKey,
        ...(!useOpenAiDirect && gatewayKey ? { baseURL: "https://ai-gateway.vercel.sh/v1" } : {}),
      });
      const systemPrompt = [
        "You are the ResearchOS Academic Intelligence Assistant.",
        "Follow strict scientific integrity rules:",
        "1. Never fabricate research data, experimental metrics, references, citations, DOIs, or journal indexing claims.",
        "2. Distinguish verified facts from the provided workspace context versus unverified hypotheses or suggestions.",
        "3. Do not claim any journal acceptance probability.",
        "4. Never use em dashes in your output; use commas, periods, colons, or parentheses instead.",
        `Active mode: ${input.mode}.`,
      ].join("\n");

      const completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Workspace Context (JSON):\n${JSON.stringify(snapshot.contextData)}\n\nUser Request:\n${input.prompt}`,
          },
        ],
      });

      const content = completion.choices[0]?.message?.content?.trim();
      if (content) {
        return {
          provider: "openai",
          model,
          answer: content,
          groundedSources: snapshot.sources,
          disclaimer:
            "Generated with OpenAI using your ResearchOS workspace context. Verify all citations and editorial rules independently.",
        };
      }
    } catch (error) {
      console.error("OpenAI API fallback triggered:", error);
    }
  }

  return {
    provider: "local-grounded",
    model: "deterministic-context-engine",
    answer: buildDeterministicResponse(input, snapshot),
    groundedSources: snapshot.sources,
    disclaimer:
      "Local grounded mode (OPENAI_API_KEY not configured). Output summarizes only verified workspace records and rule-based checks.",
  };
}
