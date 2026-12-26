-- ResearchOS PostgreSQL + pgvector Schema (Supabase Ready)
-- Covers all 20 core tables, soft deletion, indexes, and Row Level Security.

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  institution text not null default '',
  academic_position text not null default '',
  orcid_id text,
  scopus_author_id text,
  wos_researcher_id text,
  scholar_url text,
  institutional_url text,
  education jsonb not null default '[]'::jsonb,
  awards jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  conferences jsonb not null default '[]'::jsonb,
  editorial_roles jsonb not null default '[]'::jsonb,
  research_interests text[] not null default '{}',
  total_citations integer not null default 0,
  h_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. research_projects
create table if not exists public.research_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_code text not null,
  title text not null,
  abstract text not null default '',
  background text not null default '',
  research_problem text not null default '',
  research_gap text not null default '',
  novelty text not null default '',
  objectives text not null default '',
  research_questions text not null default '',
  methodology text not null default '',
  domain text not null default '',
  keywords text[] not null default '{}',
  related_publications text[] not null default '{}',
  research_team text[] not null default '{}',
  target_journal text not null default '',
  logbook_notes jsonb not null default '[]'::jsonb,
  status text not null default 'Idea',
  priority text not null default 'Medium',
  start_date date,
  target_date date,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. journals (declared before manuscripts FK)
create table if not exists public.journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  journal_name text not null,
  publisher text not null default '',
  issn text,
  eissn text,
  website text,
  scope text not null default '',
  article_types text[] not null default '{}',
  methodologies text[] not null default '{}',
  indexing_sources text[] not null default '{}',
  quartile text not null default 'Unranked',
  quartile_year integer,
  access_model text not null default 'Hybrid',
  apc numeric(12,2),
  apc_currency text not null default 'USD',
  review_duration text,
  publication_frequency text,
  citation_metric text,
  is_shortlisted boolean not null default false,
  is_watchlisted boolean not null default false,
  verification_status text not null default 'Unverified',
  predatory_flag boolean not null default false,
  predatory_reason text,
  verification_source text,
  last_verified_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. manuscripts
create table if not exists public.manuscripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  title text not null,
  alternative_title text,
  abstract text not null default '',
  keywords text[] not null default '{}',
  manuscript_type text not null default 'Original Research',
  manuscript_status text not null default 'Idea',
  target_journal_id uuid references public.journals(id) on delete set null,
  target_journal_name text,
  target_publisher text,
  journal_quartile text,
  indexing text[] not null default '{}',
  submission_date date,
  manuscript_id_external text,
  doi text,
  publication_url text,
  publication_date date,
  apc_amount numeric(12,2),
  currency text not null default 'USD',
  version integer not null default 1,
  revision_history jsonb not null default '[]'::jsonb,
  reviewer_comments jsonb not null default '[]'::jsonb,
  response_to_reviewer text not null default '',
  submission_checklist jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. authors
create table if not exists public.authors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  affiliation text not null default '',
  email text,
  orcid_id text,
  created_at timestamptz not null default now()
);

-- 5. manuscript_authors
create table if not exists public.manuscript_authors (
  id uuid primary key default gen_random_uuid(),
  manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
  author_id uuid not null references public.authors(id) on delete cascade,
  author_order integer not null default 1,
  is_corresponding_author boolean not null default false
);

-- 7. submissions
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
  journal_id uuid references public.journals(id) on delete set null,
  journal_name text not null default '',
  submission_round integer not null default 1,
  manuscript_id_external text,
  submission_date date not null default current_date,
  current_status text not null default 'Submitted',
  decision_date date,
  revision_deadline date,
  notes text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. submission_events (append-only historical log)
create table if not exists public.submission_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  event_type text not null,
  previous_status text,
  new_status text not null,
  event_date date not null default current_date,
  description text not null default '',
  attachment_url text,
  created_at timestamptz not null default now()
);

-- 9. research_tasks
create table if not exists public.research_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  manuscript_id uuid references public.manuscripts(id) on delete set null,
  title text not null,
  description text not null default '',
  priority text not null default 'Medium',
  status text not null default 'Todo',
  due_date date,
  completed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. research_datasets
create table if not exists public.research_datasets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  dataset_name text not null,
  description text not null default '',
  source text not null default '',
  format text not null default 'CSV',
  record_count integer,
  collection_method text not null default '',
  collection_date date,
  license text not null default 'CC-BY-4.0',
  repository_url text,
  privacy_level text not null default 'Internal',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 11. experiments
create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  dataset_id uuid references public.research_datasets(id) on delete set null,
  experiment_code text not null,
  experiment_name text not null,
  model_name text not null default '',
  configuration jsonb not null default '{}'::jsonb,
  training_parameters jsonb not null default '{}'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  results text not null default '',
  notes text not null default '',
  experiment_date date,
  artifact_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 12. intellectual_properties
create table if not exists public.intellectual_properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  title text not null,
  category text not null,
  description text not null default '',
  creators text[] not null default '{}',
  ownership text not null default '',
  creation_date date,
  registration_status text not null default 'Idea',
  registration_number text,
  registration_date date,
  certificate_url text,
  commercialization_status text not null default 'None',
  estimated_value text,
  license text,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. documents (with pgvector embedding for RAG)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  manuscript_id uuid references public.manuscripts(id) on delete set null,
  document_name text not null,
  document_type text not null default 'Paper',
  storage_path text not null default '',
  version integer not null default 1,
  extracted_text text not null default '',
  embedding vector(1536),
  metadata jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 14. research_goals
create table if not exists public.research_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  pillar text not null default '',
  goal_type text not null default 'Publication',
  target_value integer not null default 1,
  current_value integer not null default 0,
  start_date date,
  target_date date,
  status text not null default 'Active',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 15. roadmap_milestones
create table if not exists public.roadmap_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  goal_id uuid references public.research_goals(id) on delete set null,
  quarter text not null default 'Q1',
  title text not null,
  description text not null default '',
  expected_output text not null default '',
  start_date date,
  due_date date,
  status text not null default 'Planned',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 16. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  context_type text not null default 'general',
  created_at timestamptz not null default now()
);

-- 17. ai_messages
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 18. ai_recommendations
create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recommendation_type text not null,
  title text not null,
  explanation text not null,
  evidence jsonb not null default '{}'::jsonb,
  priority text not null default 'Medium',
  status text not null default 'Open',
  created_at timestamptz not null default now()
);

-- 19. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  notification_type text not null default 'Deadline',
  related_entity text,
  is_read boolean not null default false,
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

-- 20. external_sync_logs
create table if not exists public.external_sync_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null,
  sync_type text not null,
  sync_status text not null,
  records_processed integer not null default 0,
  error_message text,
  synced_at timestamptz not null default now()
);

-- Indexes for frequent queries
create index if not exists idx_projects_user_status on public.research_projects(user_id, status) where deleted_at is null;
create index if not exists idx_manuscripts_user_status on public.manuscripts(user_id, manuscript_status) where deleted_at is null;
create index if not exists idx_submissions_manuscript on public.submissions(manuscript_id, submission_date desc);
create index if not exists idx_submission_events_sub on public.submission_events(submission_id, event_date desc);
create index if not exists idx_tasks_user_due on public.research_tasks(user_id, status, due_date);
create index if not exists idx_journals_quartile on public.journals(quartile, access_model);
create index if not exists idx_documents_embedding on public.documents using ivfflat (embedding vector_cosine_ops) with (lists = 50);

-- Enable Row Level Security on all user-owned tables
alter table public.profiles enable row level security;
alter table public.research_projects enable row level security;
alter table public.manuscripts enable row level security;
alter table public.authors enable row level security;
alter table public.manuscript_authors enable row level security;
alter table public.journals enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_events enable row level security;
alter table public.research_tasks enable row level security;
alter table public.research_datasets enable row level security;
alter table public.experiments enable row level security;
alter table public.intellectual_properties enable row level security;
alter table public.documents enable row level security;
alter table public.research_goals enable row level security;
alter table public.roadmap_milestones enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_recommendations enable row level security;
alter table public.notifications enable row level security;
alter table public.external_sync_logs enable row level security;

-- Owner isolation policies
create policy "profiles_owner" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "projects_owner" on public.research_projects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "manuscripts_owner" on public.manuscripts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "authors_owner" on public.authors for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "manuscript_authors_owner" on public.manuscript_authors for all
  using (exists (select 1 from public.manuscripts m where m.id = manuscript_id and m.user_id = auth.uid()));
create policy "journals_read_shared_or_owned" on public.journals for select using (user_id is null or auth.uid() = user_id);
create policy "journals_write_owned" on public.journals for insert with check (auth.uid() = user_id);
create policy "journals_update_owned" on public.journals for update using (auth.uid() = user_id);
create policy "submissions_owner" on public.submissions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "submission_events_owner" on public.submission_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_owner" on public.research_tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "datasets_owner" on public.research_datasets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "experiments_owner" on public.experiments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ip_owner" on public.intellectual_properties for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "documents_owner" on public.documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals_owner" on public.research_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "milestones_owner" on public.roadmap_milestones for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_conversations_owner" on public.ai_conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_messages_owner" on public.ai_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_recommendations_owner" on public.ai_recommendations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_owner" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sync_logs_owner" on public.external_sync_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
