import { getDb } from "./sqlite";
import { safeJsonParse } from "../utils";
import {
  DEFAULT_MATCHING_WEIGHTS,
  type Experiment,
  type ExternalSyncLog,
  type IntellectualProperty,
  type Journal,
  type Manuscript,
  type MatchingWeights,
  type NotificationItem,
  type Profile,
  type ResearchDataset,
  type ResearchDocument,
  type ResearchGoal,
  type ResearchProject,
  type ResearchTask,
  type RoadmapMilestone,
  type Submission,
  type SubmissionEvent,
} from "../types";

function asBool(val: unknown): boolean {
  return val === 1 || val === true || val === "true";
}

export function getSetting<T>(key: string, fallback: T): T {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM workspace_settings WHERE key = ?")
    .get(key) as { value?: string } | undefined;
  if (!row?.value) return fallback;
  return safeJsonParse<T>(row.value, fallback);
}

export function setSetting(key: string, value: unknown): void {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
  ).run(key, typeof value === "string" ? value : JSON.stringify(value), new Date().toISOString());
}

export function isDemoActive(): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM workspace_settings WHERE key = ?")
    .get("demo_active") as { value?: string } | undefined;
  return row?.value === "true";
}

export function getMatchingWeights(): MatchingWeights {
  return getSetting<MatchingWeights>("matching_weights", DEFAULT_MATCHING_WEIGHTS);
}

export function getProfile(): Profile {
  const db = getDb();
  const row = db.prepare("SELECT * FROM profiles WHERE id = 'local-user'").get() as Record<
    string,
    unknown
  >;
  return {
    id: String(row.id),
    full_name: String(row.full_name || ""),
    email: String(row.email || ""),
    institution: String(row.institution || ""),
    academic_position: String(row.academic_position || ""),
    orcid_id: row.orcid_id ? String(row.orcid_id) : null,
    scopus_author_id: row.scopus_author_id ? String(row.scopus_author_id) : null,
    wos_researcher_id: row.wos_researcher_id ? String(row.wos_researcher_id) : null,
    scholar_url: row.scholar_url ? String(row.scholar_url) : null,
    institutional_url: row.institutional_url ? String(row.institutional_url) : null,
    education: safeJsonParse(String(row.education || "[]"), []),
    awards: safeJsonParse(String(row.awards || "[]"), []),
    certifications: safeJsonParse(String(row.certifications || "[]"), []),
    conferences: safeJsonParse(String(row.conferences || "[]"), []),
    editorial_roles: safeJsonParse(String(row.editorial_roles || "[]"), []),
    research_interests: safeJsonParse(String(row.research_interests || "[]"), []),
    total_citations: Number(row.total_citations || 0),
    h_index: Number(row.h_index || 0),
    updated_at: String(row.updated_at || ""),
  };
}

export function listProjects(): ResearchProject[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM research_projects WHERE deleted_at IS NULL ORDER BY updated_at DESC"
    )
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    project_code: String(r.project_code),
    title: String(r.title),
    abstract: String(r.abstract || ""),
    background: String(r.background || ""),
    research_problem: String(r.research_problem || ""),
    research_gap: String(r.research_gap || ""),
    novelty: String(r.novelty || ""),
    objectives: String(r.objectives || ""),
    research_questions: String(r.research_questions || ""),
    methodology: String(r.methodology || ""),
    domain: String(r.domain || "General"),
    keywords: safeJsonParse(String(r.keywords || "[]"), []),
    related_publications: safeJsonParse(String(r.related_publications || "[]"), []),
    research_team: safeJsonParse(String(r.research_team || "[]"), []),
    target_journal: String(r.target_journal || ""),
    logbook_notes: safeJsonParse(String(r.logbook_notes || "[]"), []),
    status: String(r.status) as ResearchProject["status"],
    priority: (String(r.priority || "Medium") as ResearchProject["priority"]),
    start_date: r.start_date ? String(r.start_date) : null,
    target_date: r.target_date ? String(r.target_date) : null,
    is_demo: asBool(r.is_demo),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

export function getProjectById(id: string): ResearchProject | null {
  return listProjects().find((p) => p.id === id) || null;
}

export function listManuscripts(): Manuscript[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.*, p.title AS project_title
       FROM manuscripts m
       LEFT JOIN research_projects p ON p.id = m.project_id
       WHERE m.deleted_at IS NULL
       ORDER BY m.updated_at DESC`
    )
    .all();

  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    project_title: r.project_title ? String(r.project_title) : null,
    title: String(r.title),
    alternative_title: r.alternative_title ? String(r.alternative_title) : null,
    abstract: String(r.abstract || ""),
    keywords: safeJsonParse(String(r.keywords || "[]"), []),
    authors: safeJsonParse(String(r.authors || "[]"), []),
    corresponding_author: String(r.corresponding_author || ""),
    manuscript_type: String(r.manuscript_type || "Original Research"),
    manuscript_status: String(r.manuscript_status) as Manuscript["manuscript_status"],
    target_journal_id: r.target_journal_id ? String(r.target_journal_id) : null,
    target_journal_name: r.target_journal_name ? String(r.target_journal_name) : null,
    target_publisher: r.target_publisher ? String(r.target_publisher) : null,
    journal_quartile: r.journal_quartile ? String(r.journal_quartile) : null,
    indexing: safeJsonParse(String(r.indexing || "[]"), []),
    submission_date: r.submission_date ? String(r.submission_date) : null,
    manuscript_id_external: r.manuscript_id_external
      ? String(r.manuscript_id_external)
      : null,
    doi: r.doi ? String(r.doi) : null,
    publication_url: r.publication_url ? String(r.publication_url) : null,
    publication_date: r.publication_date ? String(r.publication_date) : null,
    apc_amount: r.apc_amount !== null && r.apc_amount !== undefined ? Number(r.apc_amount) : null,
    currency: String(r.currency || "USD"),
    version: Number(r.version || 1),
    revision_history: safeJsonParse(String(r.revision_history || "[]"), []),
    reviewer_comments: safeJsonParse(String(r.reviewer_comments || "[]"), []),
    response_to_reviewer: String(r.response_to_reviewer || ""),
    submission_checklist: safeJsonParse(String(r.submission_checklist || "[]"), []),
    is_demo: asBool(r.is_demo),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

export function listJournals(): Journal[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM journals ORDER BY is_shortlisted DESC, journal_name ASC").all();
  return rows.map((r) => ({
    id: String(r.id),
    journal_name: String(r.journal_name),
    publisher: String(r.publisher || ""),
    issn: r.issn ? String(r.issn) : null,
    eissn: r.eissn ? String(r.eissn) : null,
    website: r.website ? String(r.website) : null,
    scope: String(r.scope || ""),
    article_types: safeJsonParse(String(r.article_types || "[]"), []),
    methodologies: safeJsonParse(String(r.methodologies || "[]"), []),
    indexing_sources: safeJsonParse(String(r.indexing_sources || "[]"), []),
    quartile: String(r.quartile || "Unranked"),
    quartile_year: r.quartile_year ? Number(r.quartile_year) : null,
    access_model: String(r.access_model || "Hybrid") as Journal["access_model"],
    apc: r.apc !== null && r.apc !== undefined ? Number(r.apc) : null,
    apc_currency: String(r.apc_currency || "USD"),
    review_duration: r.review_duration ? String(r.review_duration) : null,
    publication_frequency: r.publication_frequency ? String(r.publication_frequency) : null,
    citation_metric: r.citation_metric ? String(r.citation_metric) : null,
    is_shortlisted: asBool(r.is_shortlisted),
    is_watchlisted: asBool(r.is_watchlisted),
    verification_status: String(
      r.verification_status || "Unverified"
    ) as Journal["verification_status"],
    predatory_flag: asBool(r.predatory_flag),
    predatory_reason: r.predatory_reason ? String(r.predatory_reason) : null,
    verification_source: r.verification_source ? String(r.verification_source) : null,
    last_verified_at: r.last_verified_at ? String(r.last_verified_at) : null,
    is_demo: asBool(r.is_demo),
  }));
}

export function listSubmissions(): Submission[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.*, m.title AS manuscript_title
       FROM submissions s
       LEFT JOIN manuscripts m ON m.id = s.manuscript_id
       ORDER BY s.submission_date DESC`
    )
    .all();

  const eventsStmt = db.prepare(
    "SELECT * FROM submission_events WHERE submission_id = ? ORDER BY event_date DESC, created_at DESC"
  );

  return rows.map((r) => {
    const eventsRaw = eventsStmt.all(String(r.id));
    const events: SubmissionEvent[] = eventsRaw.map((e) => ({
      id: String(e.id),
      submission_id: String(e.submission_id),
      event_type: String(e.event_type),
      previous_status: e.previous_status ? String(e.previous_status) : null,
      new_status: String(e.new_status),
      event_date: String(e.event_date),
      description: String(e.description || ""),
      attachment_url: e.attachment_url ? String(e.attachment_url) : null,
      created_at: String(e.created_at),
    }));

    return {
      id: String(r.id),
      manuscript_id: String(r.manuscript_id),
      manuscript_title: r.manuscript_title ? String(r.manuscript_title) : undefined,
      journal_id: r.journal_id ? String(r.journal_id) : null,
      journal_name: String(r.journal_name || ""),
      submission_round: Number(r.submission_round || 1),
      manuscript_id_external: r.manuscript_id_external
        ? String(r.manuscript_id_external)
        : null,
      submission_date: String(r.submission_date),
      current_status: String(r.current_status) as Submission["current_status"],
      decision_date: r.decision_date ? String(r.decision_date) : null,
      revision_deadline: r.revision_deadline ? String(r.revision_deadline) : null,
      notes: String(r.notes || ""),
      is_demo: asBool(r.is_demo),
      events,
    };
  });
}

export function listTasks(): ResearchTask[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM research_tasks ORDER BY due_date ASC, created_at DESC")
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    manuscript_id: r.manuscript_id ? String(r.manuscript_id) : null,
    title: String(r.title),
    description: String(r.description || ""),
    priority: String(r.priority || "Medium") as ResearchTask["priority"],
    status: String(r.status || "Todo") as ResearchTask["status"],
    due_date: r.due_date ? String(r.due_date) : null,
    completed_at: r.completed_at ? String(r.completed_at) : null,
    is_demo: asBool(r.is_demo),
  }));
}

export function listDatasets(): ResearchDataset[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM research_datasets ORDER BY created_at DESC").all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    dataset_name: String(r.dataset_name),
    description: String(r.description || ""),
    source: String(r.source || ""),
    format: String(r.format || "CSV"),
    record_count: r.record_count !== null && r.record_count !== undefined ? Number(r.record_count) : null,
    collection_method: String(r.collection_method || ""),
    collection_date: r.collection_date ? String(r.collection_date) : null,
    license: String(r.license || ""),
    repository_url: r.repository_url ? String(r.repository_url) : null,
    privacy_level: String(r.privacy_level || "Internal") as ResearchDataset["privacy_level"],
    is_demo: asBool(r.is_demo),
  }));
}

export function listExperiments(): Experiment[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM experiments ORDER BY experiment_date DESC, created_at DESC").all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    dataset_id: r.dataset_id ? String(r.dataset_id) : null,
    experiment_code: String(r.experiment_code),
    experiment_name: String(r.experiment_name),
    model_name: String(r.model_name || ""),
    configuration: safeJsonParse(String(r.configuration || "{}"), {}),
    training_parameters: safeJsonParse(String(r.training_parameters || "{}"), {}),
    metrics: safeJsonParse(String(r.metrics || "{}"), {}),
    results: String(r.results || ""),
    notes: String(r.notes || ""),
    experiment_date: r.experiment_date ? String(r.experiment_date) : null,
    artifact_url: r.artifact_url ? String(r.artifact_url) : null,
    is_demo: asBool(r.is_demo),
  }));
}

export function listWorks(): IntellectualProperty[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM intellectual_properties WHERE deleted_at IS NULL ORDER BY updated_at DESC"
    )
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    title: String(r.title),
    category: String(r.category) as IntellectualProperty["category"],
    description: String(r.description || ""),
    creators: safeJsonParse(String(r.creators || "[]"), []),
    ownership: String(r.ownership || ""),
    creation_date: r.creation_date ? String(r.creation_date) : null,
    registration_status: String(r.registration_status) as IntellectualProperty["registration_status"],
    registration_number: r.registration_number ? String(r.registration_number) : null,
    registration_date: r.registration_date ? String(r.registration_date) : null,
    certificate_url: r.certificate_url ? String(r.certificate_url) : null,
    commercialization_status: String(r.commercialization_status || "None"),
    estimated_value: r.estimated_value ? String(r.estimated_value) : null,
    license: r.license ? String(r.license) : null,
    is_demo: asBool(r.is_demo),
  }));
}

export function listDocuments(): ResearchDocument[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM documents ORDER BY created_at DESC").all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    manuscript_id: r.manuscript_id ? String(r.manuscript_id) : null,
    document_name: String(r.document_name),
    document_type: String(r.document_type || "Paper"),
    storage_path: String(r.storage_path || ""),
    version: Number(r.version || 1),
    extracted_text: String(r.extracted_text || ""),
    is_demo: asBool(r.is_demo),
    created_at: String(r.created_at),
  }));
}

export function listGoals(): ResearchGoal[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM research_goals ORDER BY created_at DESC").all();
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    pillar: String(r.pillar || ""),
    goal_type: String(r.goal_type || "Publication"),
    target_value: Number(r.target_value || 1),
    current_value: Number(r.current_value || 0),
    start_date: r.start_date ? String(r.start_date) : null,
    target_date: r.target_date ? String(r.target_date) : null,
    status: String(r.status || "Active") as ResearchGoal["status"],
    is_demo: asBool(r.is_demo),
  }));
}

export function listMilestones(): RoadmapMilestone[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM roadmap_milestones ORDER BY quarter ASC, due_date ASC")
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    project_id: r.project_id ? String(r.project_id) : null,
    goal_id: r.goal_id ? String(r.goal_id) : null,
    quarter: String(r.quarter || "Q1") as RoadmapMilestone["quarter"],
    title: String(r.title),
    description: String(r.description || ""),
    expected_output: String(r.expected_output || ""),
    start_date: r.start_date ? String(r.start_date) : null,
    due_date: r.due_date ? String(r.due_date) : null,
    status: String(r.status || "Planned") as RoadmapMilestone["status"],
    is_demo: asBool(r.is_demo),
  }));
}

export function listNotifications(): NotificationItem[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications ORDER BY is_read ASC, created_at DESC LIMIT 30")
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    message: String(r.message),
    notification_type: String(r.notification_type),
    related_entity: r.related_entity ? String(r.related_entity) : null,
    is_read: asBool(r.is_read),
    scheduled_at: r.scheduled_at ? String(r.scheduled_at) : null,
    created_at: String(r.created_at),
  }));
}

export function listSyncLogs(): ExternalSyncLog[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM external_sync_logs ORDER BY synced_at DESC LIMIT 20")
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    source: String(r.source),
    sync_type: String(r.sync_type),
    sync_status: String(r.sync_status) as ExternalSyncLog["sync_status"],
    records_processed: Number(r.records_processed || 0),
    error_message: r.error_message ? String(r.error_message) : null,
    synced_at: String(r.synced_at),
  }));
}

export interface DailyMissionTask {
  id: string;
  title: string;
  reason: string;
  href: string;
  priority: "High" | "Medium" | "Low";
}

export function buildOverviewData() {
  const profile = getProfile();
  const projects = listProjects();
  const manuscripts = listManuscripts();
  const submissions = listSubmissions();
  const works = listWorks();
  const tasks = listTasks();
  const milestones = listMilestones();
  const notifications = listNotifications();
  const demoActive = isDemoActive();

  const currentYear = new Date().getFullYear();

  const activeProjects = projects.filter((p) => p.status !== "Completed").length;
  const publishedPapers = manuscripts.filter(
    (m) => m.manuscript_status === "Published"
  ).length;
  const underReview = manuscripts.filter(
    (m) => m.manuscript_status === "Under Review"
  ).length;
  const inRevision = manuscripts.filter(
    (m) => m.manuscript_status === "Revision"
  ).length;
  const acceptedPapers = manuscripts.filter(
    (m) =>
      m.manuscript_status === "Accepted" ||
      m.manuscript_status === "In Production" ||
      m.manuscript_status === "Published"
  ).length;
  const rejectedPapers = manuscripts.filter(
    (m) => m.manuscript_status === "Rejected"
  ).length;
  const submissionsThisYear = submissions.filter((s) =>
    s.submission_date.startsWith(String(currentYear))
  ).length;

  // Annual publication & submission counts derived strictly from real database records
  const yearMap = new Map<string, { year: string; published: number; submitted: number }>();
  for (const m of manuscripts) {
    const pubYear = m.publication_date?.slice(0, 4);
    if (pubYear && m.manuscript_status === "Published") {
      const entry = yearMap.get(pubYear) || { year: pubYear, published: 0, submitted: 0 };
      entry.published += 1;
      yearMap.set(pubYear, entry);
    }
  }
  for (const s of submissions) {
    const subYear = s.submission_date.slice(0, 4);
    const entry = yearMap.get(subYear) || { year: subYear, published: 0, submitted: 0 };
    entry.submitted += 1;
    yearMap.set(subYear, entry);
  }
  const annualSeries = Array.from(yearMap.values()).sort((a, b) =>
    a.year.localeCompare(b.year)
  );

  // Project status distribution
  const projectDistMap = new Map<string, number>();
  for (const p of projects) {
    projectDistMap.set(p.status, (projectDistMap.get(p.status) || 0) + 1);
  }
  const projectDistribution = Array.from(projectDistMap.entries()).map(
    ([status, count]) => ({ status, count })
  );

  // Manuscript status distribution
  const msDistMap = new Map<string, number>();
  for (const m of manuscripts) {
    msDistMap.set(
      m.manuscript_status,
      (msDistMap.get(m.manuscript_status) || 0) + 1
    );
  }
  const manuscriptDistribution = Array.from(msDistMap.entries()).map(
    ([status, count]) => ({ status, count })
  );

  // Upcoming deadlines from submissions, tasks, and milestones
  const deadlines: Array<{
    id: string;
    label: string;
    date: string;
    kind: string;
    href: string;
  }> = [];

  for (const s of submissions) {
    if (s.revision_deadline && s.current_status === "Revision") {
      deadlines.push({
        id: `sub-${s.id}`,
        label: `Revision due: ${s.manuscript_title || s.journal_name}`,
        date: s.revision_deadline,
        kind: "Revision",
        href: "/publications/submissions",
      });
    }
  }
  for (const t of tasks) {
    if (t.due_date && t.status !== "Done") {
      deadlines.push({
        id: `task-${t.id}`,
        label: t.title,
        date: t.due_date,
        kind: "Task",
        href: "/roadmap",
      });
    }
  }
  for (const ms of milestones) {
    if (ms.due_date && ms.status !== "Completed") {
      deadlines.push({
        id: `ms-${ms.id}`,
        label: `${ms.quarter}: ${ms.title}`,
        date: ms.due_date,
        kind: "Milestone",
        href: "/roadmap",
      });
    }
  }
  deadlines.sort((a, b) => a.date.localeCompare(b.date));

  // Today's Research Mission: max 3 tasks strictly derived from active data (never invented)
  const dailyMission: DailyMissionTask[] = [];
  const openRevision = manuscripts.find((m) => m.manuscript_status === "Revision");
  if (openRevision) {
    dailyMission.push({
      id: `mission-rev-${openRevision.id}`,
      title: `Finalize revision for "${openRevision.title}"`,
      reason: `Status is Revision${
        openRevision.target_journal_name
          ? ` at ${openRevision.target_journal_name}`
          : ""
      }.`,
      href: `/publications/${openRevision.id}`,
      priority: "High",
    });
  }
  const pendingTasks = tasks
    .filter((t) => t.status !== "Done")
    .sort((a, b) => {
      const pWeight = { High: 0, Medium: 1, Low: 2 };
      return pWeight[a.priority] - pWeight[b.priority];
    });
  for (const t of pendingTasks) {
    if (dailyMission.length >= 3) break;
    dailyMission.push({
      id: `mission-task-${t.id}`,
      title: t.title,
      reason: t.due_date ? `Due ${t.due_date} (${t.priority} priority).` : `${t.priority} priority research task.`,
      href: t.project_id ? `/research/${t.project_id}` : "/roadmap",
      priority: t.priority,
    });
  }
  if (dailyMission.length < 3) {
    const readyMs = manuscripts.find(
      (m) => m.manuscript_status === "Drafting" || m.manuscript_status === "Ready to Submit"
    );
    if (readyMs) {
      dailyMission.push({
        id: `mission-ms-${readyMs.id}`,
        title: `Run journal match & checklist for "${readyMs.title}"`,
        reason: `Currently in ${readyMs.manuscript_status} stage.`,
        href: `/publications/${readyMs.id}`,
        priority: "Medium",
      });
    }
  }

  return {
    demoActive,
    kpis: {
      totalProjects: projects.length,
      activeProjects,
      totalManuscripts: manuscripts.length,
      publishedPapers,
      underReview,
      inRevision,
      totalCitations: profile.total_citations,
      hIndex: profile.h_index,
      totalWorks: works.length,
      totalOutputs: publishedPapers + works.length,
      submissionsThisYear,
      acceptedPapers,
      rejectedPapers,
    },
    annualSeries,
    projectDistribution,
    manuscriptDistribution,
    deadlines: deadlines.slice(0, 6),
    dailyMission: dailyMission.slice(0, 3),
    recentProjects: projects.slice(0, 4),
    recentManuscripts: manuscripts.slice(0, 4),
    milestones: milestones.slice(0, 4),
    unreadNotifications: notifications.filter((n) => !n.is_read).length,
    notifications: notifications.slice(0, 5),
  };
}
