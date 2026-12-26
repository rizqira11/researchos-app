export const PROJECT_STATUSES = [
  "Idea",
  "Literature Review",
  "Research Design",
  "Data Collection",
  "Experiment",
  "Analysis",
  "Manuscript Writing",
  "Submitted",
  "Completed",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MANUSCRIPT_STATUSES = [
  "Idea",
  "Drafting",
  "Internal Review",
  "Ready to Submit",
  "Submitted",
  "Under Review",
  "Revision",
  "Accepted",
  "In Production",
  "Published",
  "Rejected",
  "Withdrawn",
  "On Hold",
] as const;

export type ManuscriptStatus = (typeof MANUSCRIPT_STATUSES)[number];

export const IP_CATEGORIES = [
  "Software / Computer Program",
  "Patent",
  "Copyright / Hak Cipta",
  "Industrial Design",
  "Research Prototype",
  "Dataset",
  "Book / Book Chapter",
  "Technology Product",
  "Research Innovation",
  "Other Academic Works",
] as const;

export type IpCategory = (typeof IP_CATEGORIES)[number];

export const IP_STATUSES = [
  "Idea",
  "Development",
  "Prototype",
  "Completed",
  "Registered",
  "Granted",
  "Commercialized",
] as const;

export type IpStatus = (typeof IP_STATUSES)[number];

export interface MatchingWeights {
  scope: number;
  methodology: number;
  articleType: number;
  audience: number;
  requirements: number;
}

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  scope: 35,
  methodology: 20,
  articleType: 15,
  audience: 15,
  requirements: 15,
};

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  institution: string;
  academic_position: string;
  orcid_id: string | null;
  scopus_author_id: string | null;
  wos_researcher_id: string | null;
  scholar_url: string | null;
  institutional_url: string | null;
  education: Array<{ degree: string; institution: string; year: string }>;
  awards: Array<{ title: string; issuer: string; year: string }>;
  certifications: Array<{ title: string; issuer: string; year: string }>;
  conferences: Array<{ name: string; role: string; year: string }>;
  editorial_roles: Array<{ journal: string; role: string; period: string }>;
  research_interests: string[];
  total_citations: number;
  h_index: number;
  updated_at: string;
}

export interface LogbookEntry {
  id: string;
  date: string;
  note: string;
  type: "Note" | "Experiment" | "Decision";
}

export interface ResearchProject {
  id: string;
  project_code: string;
  title: string;
  abstract: string;
  background: string;
  research_problem: string;
  research_gap: string;
  novelty: string;
  objectives: string;
  research_questions: string;
  methodology: string;
  domain: string;
  keywords: string[];
  related_publications: string[];
  research_team: string[];
  target_journal: string;
  logbook_notes: LogbookEntry[];
  status: ProjectStatus;
  priority: "Low" | "Medium" | "High";
  start_date: string | null;
  target_date: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewerComment {
  id: string;
  reviewer: string;
  round: number;
  severity: "Critical" | "Major" | "Minor";
  comment: string;
  status: "Open" | "Addressed";
}

export interface SubmissionChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface Manuscript {
  id: string;
  project_id: string | null;
  project_title?: string | null;
  title: string;
  alternative_title: string | null;
  abstract: string;
  keywords: string[];
  authors: string[];
  corresponding_author: string;
  manuscript_type: string;
  manuscript_status: ManuscriptStatus;
  target_journal_id: string | null;
  target_journal_name: string | null;
  target_publisher: string | null;
  journal_quartile: string | null;
  indexing: string[];
  submission_date: string | null;
  manuscript_id_external: string | null;
  doi: string | null;
  publication_url: string | null;
  publication_date: string | null;
  apc_amount: number | null;
  currency: string;
  version: number;
  revision_history: Array<{ version: number; date: string; summary: string }>;
  reviewer_comments: ReviewerComment[];
  response_to_reviewer: string;
  submission_checklist: SubmissionChecklistItem[];
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Journal {
  id: string;
  journal_name: string;
  publisher: string;
  issn: string | null;
  eissn: string | null;
  website: string | null;
  scope: string;
  article_types: string[];
  methodologies: string[];
  indexing_sources: string[];
  quartile: string;
  quartile_year: number | null;
  access_model: "Open Access" | "Subscription" | "Hybrid";
  apc: number | null;
  apc_currency: string;
  review_duration: string | null;
  publication_frequency: string | null;
  citation_metric: string | null;
  is_shortlisted: boolean;
  is_watchlisted: boolean;
  verification_status: "Verified" | "Partially Verified" | "Unverified";
  predatory_flag: boolean;
  predatory_reason: string | null;
  verification_source: string | null;
  last_verified_at: string | null;
  is_demo: boolean;
}

export interface JournalMatchResult {
  journal: Journal;
  total_score: number;
  breakdown: {
    scope: number;
    methodology: number;
    articleType: number;
    audience: number;
    requirements: number;
  };
  fits: string[];
  mismatches: string[];
  requirements_to_check: string[];
  disclaimer: string;
}

export interface SubmissionEvent {
  id: string;
  submission_id: string;
  event_type: string;
  previous_status: string | null;
  new_status: string;
  event_date: string;
  description: string;
  attachment_url: string | null;
  created_at: string;
}

export interface Submission {
  id: string;
  manuscript_id: string;
  manuscript_title?: string;
  journal_id: string | null;
  journal_name: string;
  submission_round: number;
  manuscript_id_external: string | null;
  submission_date: string;
  current_status: ManuscriptStatus;
  decision_date: string | null;
  revision_deadline: string | null;
  notes: string;
  is_demo: boolean;
  events: SubmissionEvent[];
}

export interface ResearchTask {
  id: string;
  project_id: string | null;
  manuscript_id: string | null;
  title: string;
  description: string;
  priority: "Low" | "Medium" | "High";
  status: "Todo" | "In Progress" | "Done";
  due_date: string | null;
  completed_at: string | null;
  is_demo: boolean;
}

export interface ResearchDataset {
  id: string;
  project_id: string | null;
  dataset_name: string;
  description: string;
  source: string;
  format: string;
  record_count: number | null;
  collection_method: string;
  collection_date: string | null;
  license: string;
  repository_url: string | null;
  privacy_level: "Public" | "Restricted" | "Internal" | "Confidential";
  is_demo: boolean;
}

export interface Experiment {
  id: string;
  project_id: string | null;
  dataset_id: string | null;
  experiment_code: string;
  experiment_name: string;
  model_name: string;
  configuration: Record<string, string>;
  training_parameters: Record<string, string>;
  metrics: Record<string, number | string>;
  results: string;
  notes: string;
  experiment_date: string | null;
  artifact_url: string | null;
  is_demo: boolean;
}

export interface IntellectualProperty {
  id: string;
  project_id: string | null;
  title: string;
  category: IpCategory;
  description: string;
  creators: string[];
  ownership: string;
  creation_date: string | null;
  registration_status: IpStatus;
  registration_number: string | null;
  registration_date: string | null;
  certificate_url: string | null;
  commercialization_status: string;
  estimated_value: string | null;
  license: string | null;
  is_demo: boolean;
}

export interface ResearchDocument {
  id: string;
  project_id: string | null;
  manuscript_id: string | null;
  document_name: string;
  document_type: string;
  storage_path: string;
  version: number;
  extracted_text: string;
  is_demo: boolean;
  created_at: string;
}

export interface ResearchGoal {
  id: string;
  title: string;
  pillar: string;
  goal_type: string;
  target_value: number;
  current_value: number;
  start_date: string | null;
  target_date: string | null;
  status: "Planned" | "Active" | "Completed";
  is_demo: boolean;
}

export interface RoadmapMilestone {
  id: string;
  project_id: string | null;
  goal_id: string | null;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  title: string;
  description: string;
  expected_output: string;
  start_date: string | null;
  due_date: string | null;
  status: "Planned" | "In Progress" | "Completed";
  is_demo: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  related_entity: string | null;
  is_read: boolean;
  scheduled_at: string | null;
  created_at: string;
}

export interface ExternalSyncLog {
  id: string;
  source: string;
  sync_type: string;
  sync_status: "Success" | "Partial" | "Failed";
  records_processed: number;
  error_message: string | null;
  synced_at: string;
}
