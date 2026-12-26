import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { assertValidUserId, getCurrentUserId } from "../auth/user-context";
import { DEFAULT_MATCHING_WEIGHTS } from "../types";
import { seedDemoWorkspace } from "./seed";

const MAX_OPEN_DBS = 24;
const dbInstances = new Map<string, DatabaseSync>();

function ensureSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = ${process.env.VERCEL === "1" ? "DELETE" : "WAL"};
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS workspace_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      institution TEXT NOT NULL DEFAULT '',
      academic_position TEXT NOT NULL DEFAULT '',
      orcid_id TEXT,
      scopus_author_id TEXT,
      wos_researcher_id TEXT,
      scholar_url TEXT,
      institutional_url TEXT,
      education TEXT NOT NULL DEFAULT '[]',
      awards TEXT NOT NULL DEFAULT '[]',
      certifications TEXT NOT NULL DEFAULT '[]',
      conferences TEXT NOT NULL DEFAULT '[]',
      editorial_roles TEXT NOT NULL DEFAULT '[]',
      research_interests TEXT NOT NULL DEFAULT '[]',
      total_citations INTEGER NOT NULL DEFAULT 0,
      h_index INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_projects (
      id TEXT PRIMARY KEY,
      project_code TEXT NOT NULL,
      title TEXT NOT NULL,
      abstract TEXT NOT NULL DEFAULT '',
      background TEXT NOT NULL DEFAULT '',
      research_problem TEXT NOT NULL DEFAULT '',
      research_gap TEXT NOT NULL DEFAULT '',
      novelty TEXT NOT NULL DEFAULT '',
      objectives TEXT NOT NULL DEFAULT '',
      research_questions TEXT NOT NULL DEFAULT '',
      methodology TEXT NOT NULL DEFAULT '',
      domain TEXT NOT NULL DEFAULT 'General',
      keywords TEXT NOT NULL DEFAULT '[]',
      related_publications TEXT NOT NULL DEFAULT '[]',
      research_team TEXT NOT NULL DEFAULT '[]',
      target_journal TEXT NOT NULL DEFAULT '',
      logbook_notes TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Idea',
      priority TEXT NOT NULL DEFAULT 'Medium',
      start_date TEXT,
      target_date TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journals (
      id TEXT PRIMARY KEY,
      journal_name TEXT NOT NULL,
      publisher TEXT NOT NULL DEFAULT '',
      issn TEXT,
      eissn TEXT,
      website TEXT,
      scope TEXT NOT NULL DEFAULT '',
      article_types TEXT NOT NULL DEFAULT '[]',
      methodologies TEXT NOT NULL DEFAULT '[]',
      indexing_sources TEXT NOT NULL DEFAULT '[]',
      quartile TEXT NOT NULL DEFAULT 'Unranked',
      quartile_year INTEGER,
      access_model TEXT NOT NULL DEFAULT 'Hybrid',
      apc REAL,
      apc_currency TEXT NOT NULL DEFAULT 'USD',
      review_duration TEXT,
      publication_frequency TEXT,
      citation_metric TEXT,
      is_shortlisted INTEGER NOT NULL DEFAULT 0,
      is_watchlisted INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'Unverified',
      predatory_flag INTEGER NOT NULL DEFAULT 0,
      predatory_reason TEXT,
      verification_source TEXT,
      last_verified_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS manuscripts (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      alternative_title TEXT,
      abstract TEXT NOT NULL DEFAULT '',
      keywords TEXT NOT NULL DEFAULT '[]',
      authors TEXT NOT NULL DEFAULT '[]',
      corresponding_author TEXT NOT NULL DEFAULT '',
      manuscript_type TEXT NOT NULL DEFAULT 'Original Research',
      manuscript_status TEXT NOT NULL DEFAULT 'Idea',
      target_journal_id TEXT REFERENCES journals(id) ON DELETE SET NULL,
      target_journal_name TEXT,
      target_publisher TEXT,
      journal_quartile TEXT,
      indexing TEXT NOT NULL DEFAULT '[]',
      submission_date TEXT,
      manuscript_id_external TEXT,
      doi TEXT,
      publication_url TEXT,
      publication_date TEXT,
      apc_amount REAL,
      currency TEXT NOT NULL DEFAULT 'USD',
      version INTEGER NOT NULL DEFAULT 1,
      revision_history TEXT NOT NULL DEFAULT '[]',
      reviewer_comments TEXT NOT NULL DEFAULT '[]',
      response_to_reviewer TEXT NOT NULL DEFAULT '',
      submission_checklist TEXT NOT NULL DEFAULT '[]',
      is_demo INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      manuscript_id TEXT NOT NULL REFERENCES manuscripts(id) ON DELETE CASCADE,
      journal_id TEXT REFERENCES journals(id) ON DELETE SET NULL,
      journal_name TEXT NOT NULL DEFAULT '',
      submission_round INTEGER NOT NULL DEFAULT 1,
      manuscript_id_external TEXT,
      submission_date TEXT NOT NULL,
      current_status TEXT NOT NULL DEFAULT 'Submitted',
      decision_date TEXT,
      revision_deadline TEXT,
      notes TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submission_events (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      event_date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      attachment_url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      manuscript_id TEXT REFERENCES manuscripts(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Todo',
      due_date TEXT,
      completed_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_datasets (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      dataset_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      format TEXT NOT NULL DEFAULT 'CSV',
      record_count INTEGER,
      collection_method TEXT NOT NULL DEFAULT '',
      collection_date TEXT,
      license TEXT NOT NULL DEFAULT 'CC-BY-4.0',
      repository_url TEXT,
      privacy_level TEXT NOT NULL DEFAULT 'Internal',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS experiments (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      dataset_id TEXT REFERENCES research_datasets(id) ON DELETE SET NULL,
      experiment_code TEXT NOT NULL,
      experiment_name TEXT NOT NULL,
      model_name TEXT NOT NULL DEFAULT '',
      configuration TEXT NOT NULL DEFAULT '{}',
      training_parameters TEXT NOT NULL DEFAULT '{}',
      metrics TEXT NOT NULL DEFAULT '{}',
      results TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      experiment_date TEXT,
      artifact_url TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS intellectual_properties (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      creators TEXT NOT NULL DEFAULT '[]',
      ownership TEXT NOT NULL DEFAULT '',
      creation_date TEXT,
      registration_status TEXT NOT NULL DEFAULT 'Idea',
      registration_number TEXT,
      registration_date TEXT,
      certificate_url TEXT,
      commercialization_status TEXT NOT NULL DEFAULT 'None',
      estimated_value TEXT,
      license TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      manuscript_id TEXT REFERENCES manuscripts(id) ON DELETE SET NULL,
      document_name TEXT NOT NULL,
      document_type TEXT NOT NULL DEFAULT 'Paper',
      storage_path TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      extracted_text TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_goals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      pillar TEXT NOT NULL DEFAULT '',
      goal_type TEXT NOT NULL DEFAULT 'Publication',
      target_value INTEGER NOT NULL DEFAULT 1,
      current_value INTEGER NOT NULL DEFAULT 0,
      start_date TEXT,
      target_date TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roadmap_milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      goal_id TEXT REFERENCES research_goals(id) ON DELETE SET NULL,
      quarter TEXT NOT NULL DEFAULT 'Q1',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      expected_output TEXT NOT NULL DEFAULT '',
      start_date TEXT,
      due_date TEXT,
      status TEXT NOT NULL DEFAULT 'Planned',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      context_type TEXT NOT NULL DEFAULT 'general',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_recommendations (
      id TEXT PRIMARY KEY,
      recommendation_type TEXT NOT NULL,
      title TEXT NOT NULL,
      explanation TEXT NOT NULL,
      evidence TEXT NOT NULL DEFAULT '{}',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      notification_type TEXT NOT NULL DEFAULT 'Deadline',
      related_entity TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      scheduled_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS external_sync_logs (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      sync_type TEXT NOT NULL,
      sync_status TEXT NOT NULL,
      records_processed INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      synced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS index_profiles (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL UNIQUE,
      external_id TEXT NOT NULL DEFAULT '',
      profile_url TEXT,
      documents_count INTEGER NOT NULL DEFAULT 0,
      citations_count INTEGER NOT NULL DEFAULT 0,
      h_index INTEGER NOT NULL DEFAULT 0,
      i10_index INTEGER NOT NULL DEFAULT 0,
      sinta_score_overall REAL,
      sinta_score_3yr REAL,
      sinta_cluster TEXT,
      sync_method TEXT NOT NULL DEFAULT 'Not Connected',
      last_synced_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS index_snapshots (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      recorded_date TEXT NOT NULL,
      documents_count INTEGER NOT NULL DEFAULT 0,
      citations_count INTEGER NOT NULL DEFAULT 0,
      h_index INTEGER NOT NULL DEFAULT 0,
      sinta_score_overall REAL,
      source_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grants (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      funder TEXT NOT NULL DEFAULT '',
      scheme TEXT NOT NULL DEFAULT '',
      deadline TEXT,
      max_budget REAL,
      planned_budget REAL,
      currency TEXT NOT NULL DEFAULT 'IDR',
      eligibility_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Radar',
      proposal_summary TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conferences (
      id TEXT PRIMARY KEY,
      manuscript_id TEXT REFERENCES manuscripts(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      submission_deadline TEXT,
      conference_date TEXT,
      status TEXT NOT NULL DEFAULT 'Tracking',
      website TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_costs (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'APC',
      planned_amount REAL NOT NULL DEFAULT 0,
      actual_amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'Planned',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS compliance_records (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      ethics_approval_no TEXT,
      consent_status TEXT NOT NULL DEFAULT 'Not Required',
      data_permission TEXT NOT NULL DEFAULT 'Internal',
      repo_url TEXT,
      environment_spec TEXT NOT NULL DEFAULT '',
      repro_status TEXT NOT NULL DEFAULT 'In Progress',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_memory (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES research_projects(id) ON DELETE SET NULL,
      entry_type TEXT NOT NULL DEFAULT 'Decision',
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collaborators (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      institution TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      orcid_id TEXT,
      openalex_id TEXT,
      interests TEXT NOT NULL DEFAULT '[]',
      relationship TEXT NOT NULL DEFAULT 'Potential',
      notes TEXT NOT NULL DEFAULT '',
      source_url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS references_items (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      authors TEXT NOT NULL DEFAULT '',
      year INTEGER,
      venue TEXT NOT NULL DEFAULT '',
      doi TEXT,
      zotero_key TEXT,
      bibtex TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      action TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trend_backlog (
      id TEXT PRIMARY KEY,
      opportunity_key TEXT NOT NULL UNIQUE,
      domain_id TEXT NOT NULL,
      domain_label TEXT NOT NULL,
      title TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      published_at TEXT NOT NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Saved',
      notes TEXT NOT NULL DEFAULT '',
      opportunity_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  const platforms = [
    ["idx-scopus", "Scopus"],
    ["idx-scholar", "Google Scholar"],
    ["idx-sinta", "SINTA"],
    ["idx-orcid", "ORCID / OpenAlex"],
  ];
  const insertIdx = db.prepare(
    `INSERT OR IGNORE INTO index_profiles (id, platform, updated_at) VALUES (?, ?, ?)`
  );
  for (const [pid, pname] of platforms) {
    insertIdx.run(pid, pname, now);
  }
}

export function logAudit(
  entityType: string,
  entityId: string | null,
  action: string,
  summary: string
): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, entity_type, entity_id, action, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      entityType,
      entityId,
      action,
      summary,
      new Date().toISOString()
    );
  } catch {
    // Non-blocking audit write
  }
}

export function getDbFilePath(userId = getCurrentUserId()): string {
  const safeId = assertValidUserId(userId);
  const dataDir =
    process.env.VERCEL === "1"
      ? path.join(os.tmpdir(), "researchos-data", "users")
      : path.join(process.cwd(), ".data", "users");
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, `${safeId}.sqlite`);
}

/** Makes the next getDb() open the file again after a new snapshot arrives. */
export function resetDb(userId = getCurrentUserId()): void {
  const safeId = assertValidUserId(userId);
  const existing = dbInstances.get(safeId);
  if (existing) {
    try {
      existing.close();
    } catch {
      // Ignore close errors on already-closed handle
    }
    dbInstances.delete(safeId);
  }
}

export function getDb(): DatabaseSync {
  const userId = assertValidUserId(getCurrentUserId());
  const cached = dbInstances.get(userId);
  if (cached) {
    // Refresh LRU order
    dbInstances.delete(userId);
    dbInstances.set(userId, cached);
    return cached;
  }

  if (dbInstances.size >= MAX_OPEN_DBS) {
    const oldestKey = dbInstances.keys().next().value;
    if (oldestKey) resetDb(oldestKey);
  }

  const dbPath = getDbFilePath(userId);
  const db = new DatabaseSync(dbPath);
  ensureSchema(db);

  const initialized = db
    .prepare("SELECT value FROM workspace_settings WHERE key = ?")
    .get("initialized") as { value?: string } | undefined;

  if (!initialized) {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO profiles (
        id, full_name, email, institution, academic_position, education, awards,
        certifications, conferences, editorial_roles, research_interests,
        total_citations, h_index, updated_at
      ) VALUES ('local-user', 'Researcher', '', '', '', '[]', '[]', '[]', '[]', '[]', '[]', 0, 0, ?)`
    ).run(now);
    db.prepare(
      "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
    ).run("initialized", "true", now);
    db.prepare(
      "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
    ).run("matching_weights", JSON.stringify(DEFAULT_MATCHING_WEIGHTS), now);
    db.prepare(
      "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
    ).run("demo_active", "false", now);
  }

  dbInstances.set(userId, db);
  return db;
}

export function clearDemoWorkspace(): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec(`
    DELETE FROM submission_events WHERE submission_id IN (SELECT id FROM submissions WHERE is_demo = 1);
    DELETE FROM submissions WHERE is_demo = 1;
    DELETE FROM experiments WHERE is_demo = 1;
    DELETE FROM research_datasets WHERE is_demo = 1;
    DELETE FROM documents WHERE is_demo = 1;
    DELETE FROM intellectual_properties WHERE is_demo = 1;
    DELETE FROM roadmap_milestones WHERE is_demo = 1;
    DELETE FROM research_goals WHERE is_demo = 1;
    DELETE FROM research_tasks WHERE is_demo = 1;
    DELETE FROM manuscripts WHERE is_demo = 1;
    DELETE FROM research_projects WHERE is_demo = 1;
    DELETE FROM journals WHERE is_demo = 1;
    DELETE FROM notifications WHERE id IN ('notif-1', 'notif-2');
  `);
  db.prepare(
    `UPDATE profiles SET full_name = ?, email = ?, institution = ?, academic_position = ?,
     education = '[]', awards = '[]', certifications = '[]', conferences = '[]',
     editorial_roles = '[]', research_interests = '[]', total_citations = 0, h_index = 0, updated_at = ?
     WHERE id = 'local-user'`
  ).run("Researcher", "", "", "", now);
  db.prepare(
    "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
  ).run("demo_active", "false", now);
}

export function reloadDemoWorkspace(): void {
  const db = getDb();
  const now = new Date().toISOString();
  seedDemoWorkspace(db);
  db.prepare(
    "INSERT OR REPLACE INTO workspace_settings (key, value, updated_at) VALUES (?, ?, ?)"
  ).run("demo_active", "true", now);
}
