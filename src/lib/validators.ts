import { z } from "zod";
import {
  IP_CATEGORIES,
  IP_STATUSES,
  MANUSCRIPT_STATUSES,
  PROJECT_STATUSES,
} from "./types";

export const projectSchema = z.object({
  title: z.string().trim().min(3, "Project title must be at least 3 characters"),
  project_code: z.string().trim().optional(),
  abstract: z.string().trim().default(""),
  background: z.string().trim().default(""),
  research_problem: z.string().trim().default(""),
  research_gap: z.string().trim().default(""),
  novelty: z.string().trim().default(""),
  objectives: z.string().trim().default(""),
  research_questions: z.string().trim().default(""),
  methodology: z.string().trim().default(""),
  domain: z.string().trim().default("General"),
  keywords: z.array(z.string().trim()).default([]),
  related_publications: z.array(z.string().trim()).default([]),
  research_team: z.array(z.string().trim()).default([]),
  target_journal: z.string().trim().default(""),
  status: z.enum(PROJECT_STATUSES).default("Idea"),
  priority: z.enum(["Low", "Medium", "High"]).default("Medium"),
  start_date: z.string().nullable().optional(),
  target_date: z.string().nullable().optional(),
});

export const manuscriptSchema = z.object({
  project_id: z.string().nullable().optional(),
  title: z.string().trim().min(3, "Manuscript title must be at least 3 characters"),
  alternative_title: z.string().trim().nullable().optional(),
  abstract: z.string().trim().default(""),
  keywords: z.array(z.string().trim()).default([]),
  authors: z.array(z.string().trim()).default([]),
  corresponding_author: z.string().trim().default(""),
  manuscript_type: z.string().trim().default("Original Research"),
  manuscript_status: z.enum(MANUSCRIPT_STATUSES).default("Idea"),
  target_journal_id: z.string().nullable().optional(),
  target_journal_name: z.string().trim().nullable().optional(),
  target_publisher: z.string().trim().nullable().optional(),
  journal_quartile: z.string().trim().nullable().optional(),
  indexing: z.array(z.string().trim()).default([]),
  submission_date: z.string().nullable().optional(),
  manuscript_id_external: z.string().trim().nullable().optional(),
  doi: z.string().trim().nullable().optional(),
  publication_url: z.string().trim().nullable().optional(),
  publication_date: z.string().nullable().optional(),
  apc_amount: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().default("USD"),
});

export const submissionSchema = z.object({
  manuscript_id: z.string().min(1, "Manuscript is required"),
  journal_id: z.string().nullable().optional(),
  journal_name: z.string().trim().min(2, "Journal name is required"),
  submission_round: z.number().int().min(1).default(1),
  manuscript_id_external: z.string().trim().nullable().optional(),
  submission_date: z.string().min(4),
  current_status: z.enum(MANUSCRIPT_STATUSES).default("Submitted"),
  revision_deadline: z.string().nullable().optional(),
  notes: z.string().trim().default(""),
});

export const submissionEventPatchSchema = z.object({
  new_status: z.enum(MANUSCRIPT_STATUSES),
  event_type: z.string().trim().default("Status Update"),
  event_date: z.string().min(4),
  description: z.string().trim().default(""),
  revision_deadline: z.string().nullable().optional(),
  decision_date: z.string().nullable().optional(),
});

export const journalSchema = z.object({
  journal_name: z.string().trim().min(2, "Journal name is required"),
  publisher: z.string().trim().default(""),
  issn: z.string().trim().nullable().optional(),
  eissn: z.string().trim().nullable().optional(),
  website: z.string().trim().nullable().optional(),
  scope: z.string().trim().default(""),
  article_types: z.array(z.string().trim()).default(["Original Research"]),
  methodologies: z.array(z.string().trim()).default([]),
  indexing_sources: z.array(z.string().trim()).default([]),
  quartile: z.string().trim().default("Unranked"),
  quartile_year: z.number().int().nullable().optional(),
  access_model: z.enum(["Open Access", "Subscription", "Hybrid"]).default("Hybrid"),
  apc: z.number().nonnegative().nullable().optional(),
  apc_currency: z.string().trim().default("USD"),
  review_duration: z.string().trim().nullable().optional(),
  publication_frequency: z.string().trim().nullable().optional(),
  citation_metric: z.string().trim().nullable().optional(),
  verification_status: z
    .enum(["Verified", "Partially Verified", "Unverified"])
    .default("Unverified"),
  predatory_flag: z.boolean().default(false),
  predatory_reason: z.string().trim().nullable().optional(),
  verification_source: z.string().trim().nullable().optional(),
});

export const datasetSchema = z.object({
  project_id: z.string().nullable().optional(),
  dataset_name: z.string().trim().min(2, "Dataset name is required"),
  description: z.string().trim().default(""),
  source: z.string().trim().default(""),
  format: z.string().trim().default("CSV"),
  record_count: z.number().int().nonnegative().nullable().optional(),
  collection_method: z.string().trim().default(""),
  collection_date: z.string().nullable().optional(),
  license: z.string().trim().default("CC-BY-4.0"),
  repository_url: z.string().trim().nullable().optional(),
  privacy_level: z
    .enum(["Public", "Restricted", "Internal", "Confidential"])
    .default("Internal"),
});

export const experimentSchema = z.object({
  project_id: z.string().nullable().optional(),
  dataset_id: z.string().nullable().optional(),
  experiment_name: z.string().trim().min(2, "Experiment name is required"),
  model_name: z.string().trim().default(""),
  configuration: z.record(z.string(), z.string()).default({}),
  training_parameters: z.record(z.string(), z.string()).default({}),
  metrics: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  results: z.string().trim().default(""),
  notes: z.string().trim().default(""),
  experiment_date: z.string().nullable().optional(),
  artifact_url: z.string().trim().nullable().optional(),
});

export const workSchema = z.object({
  project_id: z.string().nullable().optional(),
  title: z.string().trim().min(2, "Work title is required"),
  category: z.enum(IP_CATEGORIES),
  description: z.string().trim().default(""),
  creators: z.array(z.string().trim()).default([]),
  ownership: z.string().trim().default(""),
  creation_date: z.string().nullable().optional(),
  registration_status: z.enum(IP_STATUSES).default("Idea"),
  registration_number: z.string().trim().nullable().optional(),
  registration_date: z.string().nullable().optional(),
  certificate_url: z.string().trim().nullable().optional(),
  commercialization_status: z.string().trim().default("None"),
  estimated_value: z.string().trim().nullable().optional(),
  license: z.string().trim().nullable().optional(),
});

export const taskSchema = z.object({
  project_id: z.string().nullable().optional(),
  manuscript_id: z.string().nullable().optional(),
  title: z.string().trim().min(2, "Task title is required"),
  description: z.string().trim().default(""),
  priority: z.enum(["Low", "Medium", "High"]).default("Medium"),
  status: z.enum(["Todo", "In Progress", "Done"]).default("Todo"),
  due_date: z.string().nullable().optional(),
});

export const goalSchema = z.object({
  title: z.string().trim().min(2, "Goal title is required"),
  pillar: z.string().trim().default(""),
  goal_type: z.string().trim().default("Publication"),
  target_value: z.number().int().min(1).default(1),
  current_value: z.number().int().min(0).default(0),
  start_date: z.string().nullable().optional(),
  target_date: z.string().nullable().optional(),
  status: z.enum(["Planned", "Active", "Completed"]).default("Active"),
});

export const milestoneSchema = z.object({
  project_id: z.string().nullable().optional(),
  goal_id: z.string().nullable().optional(),
  quarter: z.enum(["Q1", "Q2", "Q3", "Q4"]).default("Q1"),
  title: z.string().trim().min(2, "Milestone title is required"),
  description: z.string().trim().default(""),
  expected_output: z.string().trim().default(""),
  start_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  status: z.enum(["Planned", "In Progress", "Completed"]).default("Planned"),
});

export const matchingWeightsSchema = z
  .object({
    scope: z.number().min(0).max(100),
    methodology: z.number().min(0).max(100),
    articleType: z.number().min(0).max(100),
    audience: z.number().min(0).max(100),
    requirements: z.number().min(0).max(100),
  })
  .refine(
    (w) => w.scope + w.methodology + w.articleType + w.audience + w.requirements === 100,
    "Matching weights must sum to 100%"
  );
