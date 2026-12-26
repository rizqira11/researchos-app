-- ResearchOS v2 Extension Tables (Indexing Monitor, Grants, Operations, Memory, Collaborators, Audit)

create table if not exists public.index_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null, -- 'Scopus' | 'Google Scholar' | 'SINTA' | 'ORCID / OpenAlex'
  external_id text not null default '',
  profile_url text,
  documents_count integer not null default 0,
  citations_count integer not null default 0,
  h_index integer not null default 0,
  i10_index integer not null default 0,
  sinta_score_overall numeric(10,2),
  sinta_score_3yr numeric(10,2),
  sinta_cluster text,
  sync_method text not null default 'Manual Snapshot',
  last_synced_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.index_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null,
  recorded_date date not null default current_date,
  documents_count integer not null default 0,
  citations_count integer not null default 0,
  h_index integer not null default 0,
  sinta_score_overall numeric(10,2),
  source_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  title text not null,
  funder text not null default '',
  scheme text not null default '',
  deadline date,
  max_budget numeric(14,2),
  planned_budget numeric(14,2),
  currency text not null default 'IDR',
  eligibility_notes text not null default '',
  status text not null default 'Radar',
  proposal_summary text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.conferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  manuscript_id uuid references public.manuscripts(id) on delete set null,
  name text not null,
  location text not null default '',
  submission_deadline date,
  conference_date date,
  status text not null default 'Tracking',
  website text,
  created_at timestamptz not null default now()
);

create table if not exists public.research_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  title text not null,
  category text not null default 'APC',
  planned_amount numeric(14,2) not null default 0,
  actual_amount numeric(14,2) not null default 0,
  currency text not null default 'USD',
  status text not null default 'Planned',
  created_at timestamptz not null default now()
);

create table if not exists public.compliance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  ethics_approval_no text,
  consent_status text not null default 'Not Required',
  data_permission text not null default 'Internal',
  repo_url text,
  environment_spec text not null default '',
  repro_status text not null default 'In Progress',
  updated_at timestamptz not null default now()
);

create table if not exists public.research_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  entry_type text not null default 'Decision',
  title text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.collaborators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  institution text not null default '',
  country text not null default '',
  orcid_id text,
  openalex_id text,
  interests text[] not null default '{}',
  relationship text not null default 'Potential',
  notes text not null default '',
  source_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.references_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  authors text not null default '',
  year integer,
  venue text not null default '',
  doi text,
  zotero_key text,
  bibtex text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null,
  entity_id text,
  action text not null,
  summary text not null,
  created_at timestamptz not null default now()
);
