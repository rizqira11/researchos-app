import type { DatabaseSync } from "node:sqlite";

export function seedDemoWorkspace(db: DatabaseSync) {
  const now = "2026-12-11T06:00:00.000Z";

  db.prepare(
    `INSERT OR REPLACE INTO profiles (
      id, full_name, email, institution, academic_position, orcid_id, scopus_author_id,
      wos_researcher_id, scholar_url, institutional_url, education, awards, certifications,
      conferences, editorial_roles, research_interests, total_citations, h_index, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "local-user",
    "Sample Researcher (Demo Profile)",
    "researcher@example.edu",
    "Demo Research Institute",
    "Lecturer & Doctoral Researcher",
    "",
    "",
    "",
    "",
    "",
    JSON.stringify([
      { degree: "Ph.D. Candidate in Computer Engineering", institution: "Demo Research Institute", year: "2024 - Present" },
      { degree: "M.Sc. in Biomedical Signal Processing", institution: "Demo University", year: "2022" },
    ]),
    JSON.stringify([
      { title: "Sample Best Paper Candidate", issuer: "Demo Symposium", year: "2025" },
    ]),
    JSON.stringify([
      { title: "Research Integrity & Peer Review Training", issuer: "Sample Academic Board", year: "2025" },
    ]),
    JSON.stringify([
      { name: "Demo Embedded Systems Conference", role: "Presenter", year: "2025" },
    ]),
    JSON.stringify([
      { journal: "Sample Biomedical Engineering Letters", role: "Reviewer", period: "2025 - 2026" },
    ]),
    JSON.stringify(["TinyML", "Wearable PPG", "Agentic AI Security", "Edge Computing"]),
    0,
    0,
    now
  );

  // Journals (real public reference titles with honest verification metadata + 1 sample predatory warning)
  const journals = [
    {
      id: "j-ieee-iot",
      journal_name: "IEEE Internet of Things Journal",
      publisher: "IEEE",
      issn: "2327-4662",
      eissn: "2327-4662",
      website: "https://ieee-iotj.org",
      scope: "IoT architecture, edge intelligence, wearable sensing, embedded TinyML, and secure connected systems.",
      article_types: ["Original Research", "Review Article", "Survey"],
      methodologies: ["Experimental", "Edge Deployment", "Signal Processing", "Simulation"],
      indexing_sources: ["Scopus", "Web of Science (SCIE)", "IEEE Xplore"],
      quartile: "Q1",
      quartile_year: 2025,
      access_model: "Hybrid",
      apc: 2495,
      apc_currency: "USD",
      review_duration: null,
      publication_frequency: "Monthly",
      citation_metric: "Verify current JCR / CiteScore via official source",
      is_shortlisted: 1,
      is_watchlisted: 1,
      verification_status: "Partially Verified",
      predatory_flag: 0,
      predatory_reason: null,
      verification_source: "ISSN Registry & Publisher Page (Sample Seed; run live OpenAlex lookup to refresh)",
      last_verified_at: "2026-12-01T00:00:00.000Z",
      is_demo: 1,
    },
    {
      id: "j-bspc",
      journal_name: "Biomedical Signal Processing and Control",
      publisher: "Elsevier",
      issn: "1746-8094",
      eissn: "1746-8108",
      website: "https://www.sciencedirect.com/journal/biomedical-signal-processing-and-control",
      scope: "Biomedical signal analysis, PPG, ECG, physiological monitoring, feature extraction, and clinical machine learning.",
      article_types: ["Original Research", "Short Communication"],
      methodologies: ["Signal Processing", "Deep Learning", "Clinical Validation", "Experimental"],
      indexing_sources: ["Scopus", "Web of Science (SCIE)", "PubMed"],
      quartile: "Q1",
      quartile_year: 2025,
      access_model: "Hybrid",
      apc: 3150,
      apc_currency: "USD",
      review_duration: null,
      publication_frequency: "Monthly",
      citation_metric: "Verify current CiteScore via ScienceDirect",
      is_shortlisted: 1,
      is_watchlisted: 0,
      verification_status: "Partially Verified",
      predatory_flag: 0,
      predatory_reason: null,
      verification_source: "Elsevier Journal Catalog (Sample Seed; run live lookup to verify)",
      last_verified_at: "2026-12-01T00:00:00.000Z",
      is_demo: 1,
    },
    {
      id: "j-computers-security",
      journal_name: "Computers & Security",
      publisher: "Elsevier",
      issn: "0167-4048",
      eissn: "1872-6208",
      website: "https://www.sciencedirect.com/journal/computers-and-security",
      scope: "Information security, AI agent security, prompt injection defense, protocol auditing, and resilient systems.",
      article_types: ["Original Research", "Review Article"],
      methodologies: ["Threat Modeling", "Empirical Evaluation", "Penetration Testing", "Formal Analysis"],
      indexing_sources: ["Scopus", "Web of Science (SCIE)"],
      quartile: "Q1",
      quartile_year: 2025,
      access_model: "Hybrid",
      apc: 3420,
      apc_currency: "USD",
      review_duration: null,
      publication_frequency: "Monthly",
      citation_metric: "Verify current CiteScore via ScienceDirect",
      is_shortlisted: 0,
      is_watchlisted: 1,
      verification_status: "Partially Verified",
      predatory_flag: 0,
      predatory_reason: null,
      verification_source: "Elsevier Journal Catalog (Sample Seed; run live lookup to verify)",
      last_verified_at: "2026-12-01T00:00:00.000Z",
      is_demo: 1,
    },
    {
      id: "j-sensors-mdpi",
      journal_name: "Sensors",
      publisher: "MDPI",
      issn: "1424-8220",
      eissn: "1424-8220",
      website: "https://www.mdpi.com/journal/sensors",
      scope: "Wearable sensors, optical PPG hardware, embedded signal acquisition, and IoT sensing applications.",
      article_types: ["Original Research", "Review Article", "Technical Note"],
      methodologies: ["Experimental", "Hardware Prototype", "Signal Processing", "Benchmarking"],
      indexing_sources: ["Scopus", "Web of Science (SCIE)", "DOAJ"],
      quartile: "Q2",
      quartile_year: 2025,
      access_model: "Open Access",
      apc: 2600,
      apc_currency: "CHF",
      review_duration: null,
      publication_frequency: "Semimonthly",
      citation_metric: "Verify current JCR / Scopus status before submission",
      is_shortlisted: 0,
      is_watchlisted: 0,
      verification_status: "Partially Verified",
      predatory_flag: 0,
      predatory_reason: null,
      verification_source: "DOAJ & Publisher Metadata (Sample Seed)",
      last_verified_at: "2026-12-01T00:00:00.000Z",
      is_demo: 1,
    },
    {
      id: "j-demo-unverified",
      journal_name: "[DEMO] Global Rapid Science Letters",
      publisher: "[DEMO] Unverified Rapid Press",
      issn: "0000-0000",
      eissn: null,
      website: null,
      scope: "Broad multidisciplinary claims covering engineering, medicine, and social science with guaranteed 72-hour acceptance.",
      article_types: ["Original Research"],
      methodologies: ["Any"],
      indexing_sources: [],
      quartile: "Unranked",
      quartile_year: null,
      access_model: "Open Access",
      apc: 450,
      apc_currency: "USD",
      review_duration: "Claims 72 hours (Red Flag)",
      publication_frequency: "Weekly",
      citation_metric: null,
      is_shortlisted: 0,
      is_watchlisted: 0,
      verification_status: "Unverified",
      predatory_flag: 1,
      predatory_reason: "Sample predatory warning test record: claims guaranteed rapid acceptance, lacks valid ISSN, and shows zero verified indexing in OpenAlex or DOAJ.",
      verification_source: "Internal Verification Heuristic (Sample Warning)",
      last_verified_at: "2026-12-01T00:00:00.000Z",
      is_demo: 1,
    },
  ];

  const insertJournal = db.prepare(
    `INSERT OR REPLACE INTO journals (
      id, journal_name, publisher, issn, eissn, website, scope, article_types, methodologies,
      indexing_sources, quartile, quartile_year, access_model, apc, apc_currency, review_duration,
      publication_frequency, citation_metric, is_shortlisted, is_watchlisted, verification_status,
      predatory_flag, predatory_reason, verification_source, last_verified_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const j of journals) {
    insertJournal.run(
      j.id, j.journal_name, j.publisher, j.issn, j.eissn, j.website, j.scope,
      JSON.stringify(j.article_types), JSON.stringify(j.methodologies),
      JSON.stringify(j.indexing_sources), j.quartile, j.quartile_year, j.access_model,
      j.apc, j.apc_currency, j.review_duration, j.publication_frequency, j.citation_metric,
      j.is_shortlisted, j.is_watchlisted, j.verification_status, j.predatory_flag,
      j.predatory_reason, j.verification_source, j.last_verified_at, j.is_demo
    );
  }

  // Projects
  const projects = [
    {
      id: "proj-ppg-tinyml",
      project_code: "RES-2026-01",
      title: "[DEMO] Quantized TinyML Artifact Rejection for Wearable Upper-Arm PPG",
      abstract: "Investigating 8-bit quantized convolutional models for real-time motion artifact filtering on microcontroller-class wearable PPG nodes.",
      background: "Wearable photoplethysmography signals degrade rapidly under ambulatory motion, causing false arrhythmia alerts and unreliable biometric extraction.",
      research_problem: "Existing deep denoising models exceed SRAM and flash budgets on Cortex-M4 wearables.",
      research_gap: "Few studies benchmark post-training int8 quantization accuracy degradation under realistic multi-axis motion stress on upper-arm PPG.",
      novelty: "Hardware-aware depthwise separable filter running under 42 KB RAM with dual-wavelength adaptive reference.",
      objectives: "1) Quantify SNR gain vs. flash footprint. 2) Validate latency under 15 ms per 4-second window.",
      research_questions: "How does int8 quantization affect SQI classification F1-score across ambulatory upper-arm recordings?",
      methodology: "Signal Processing, Edge Deployment, Experimental benchmarking on dual-wavelength PPG recordings.",
      domain: "Biomedical Edge AI",
      keywords: ["TinyML", "Wearable PPG", "Motion Artifact", "Quantization"],
      related_publications: ["Sample baseline survey (internal draft)"],
      research_team: ["Sample Researcher (Lead)"],
      target_journal: "Biomedical Signal Processing and Control",
      logbook_notes: [
        { id: "log-1", date: "2026-11-18", note: "Benchmarked int8 vs float32 latency on Cortex-M4 simulator.", type: "Experiment" },
        { id: "log-2", date: "2026-12-02", note: "Updated ablation split to separate stationary and walking windows.", type: "Decision" },
      ],
      status: "Manuscript Writing",
      priority: "High",
      start_date: "2026-06-01",
      target_date: "2027-02-15",
      is_demo: 1,
    },
    {
      id: "proj-agent-sec",
      project_code: "RES-2026-02",
      title: "[DEMO] Policy-Enforced Tool Boundaries for Autonomous Research Agents",
      abstract: "Designing deterministic capability gates that prevent indirect prompt injection from triggering unauthorized external tool execution.",
      background: "Autonomous LLM workflows increasingly ingest untrusted external documents while holding file and API execution privileges.",
      research_problem: "Prompt-only guardrails fail inconsistently when untrusted web or PDF content embeds adversarial instructions.",
      research_gap: "Lack of formal capability-token verification paired with provenance tracking across multi-step tool chains.",
      novelty: "Two-tier taint-aware tool router separating untrusted retrieved context from privileged state mutations.",
      objectives: "Evaluate attack blocking rate across 40 indirect injection scenarios without degrading benign tool recall.",
      research_questions: "Can deterministic provenance tags eliminate cross-tool privilege escalation with minimal latency overhead?",
      methodology: "Threat Modeling, Empirical Evaluation, Policy Simulation.",
      domain: "Agentic AI Security",
      keywords: ["Agentic AI", "Prompt Injection", "Capability Security", "Tool Calling"],
      related_publications: [],
      research_team: ["Sample Researcher (Lead)"],
      target_journal: "Computers & Security",
      logbook_notes: [
        { id: "log-3", date: "2026-12-04", note: "Defined 40 adversarial payload test cases across retrieval channels.", type: "Note" },
      ],
      status: "Experiment",
      priority: "High",
      start_date: "2026-09-01",
      target_date: "2027-04-30",
      is_demo: 1,
    },
    {
      id: "proj-multimodal-2027",
      project_code: "RES-2026-03",
      title: "[DEMO] Multimodal Biosignal Fusion for Cuffless Trend Estimation",
      abstract: "Exploratory study combining synchronized PPG morphology and IMU micro-vibrations to estimate vascular trend shifts.",
      background: "Single-site PPG alone struggles to decouple posture changes from true hemodynamic variations.",
      research_problem: "Calibration drift remains unresolved after 48 hours without cuff recalibration.",
      research_gap: "Limited open documentation of synchronized posture-compensated drift curves across multi-day protocols.",
      novelty: "Lightweight cross-modal attention block conditioned on posture state vectors.",
      objectives: "Formulate experimental protocol and ethics/data checklist prior to pilot acquisition.",
      research_questions: "Does posture conditioning reduce 72-hour calibration drift error compared to unconditioned baselines?",
      methodology: "Signal Processing, Clinical Validation, Multimodal Fusion.",
      domain: "Multimodal AI",
      keywords: ["Multimodal AI", "PPG", "IMU", "Hemodynamics"],
      related_publications: [],
      research_team: ["Sample Researcher (Lead)"],
      target_journal: "IEEE Internet of Things Journal",
      logbook_notes: [],
      status: "Literature Review",
      priority: "Medium",
      start_date: "2026-11-10",
      target_date: "2027-09-30",
      is_demo: 1,
    },
  ];

  const insertProject = db.prepare(
    `INSERT OR REPLACE INTO research_projects (
      id, project_code, title, abstract, background, research_problem, research_gap, novelty,
      objectives, research_questions, methodology, domain, keywords, related_publications,
      research_team, target_journal, logbook_notes, status, priority, start_date, target_date,
      is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const p of projects) {
    insertProject.run(
      p.id, p.project_code, p.title, p.abstract, p.background, p.research_problem,
      p.research_gap, p.novelty, p.objectives, p.research_questions, p.methodology,
      p.domain, JSON.stringify(p.keywords), JSON.stringify(p.related_publications),
      JSON.stringify(p.research_team), p.target_journal, JSON.stringify(p.logbook_notes),
      p.status, p.priority, p.start_date, p.target_date, p.is_demo, now, now
    );
  }

  // Manuscripts
  const manuscripts = [
    {
      id: "ms-01",
      project_id: "proj-ppg-tinyml",
      title: "[DEMO] Sub-50KB Int8 Convolutional Denoising for Wearable Upper-Arm PPG",
      alternative_title: "Edge-Efficient Motion Artifact Filtering in Ambulatory PPG",
      abstract: "We present a quantized depthwise separable neural filter designed for Cortex-M4 wearable PPG sensors. Across structured motion tests, the int8 model preserves signal quality classification while fitting within 42 KB SRAM.",
      keywords: ["TinyML", "PPG", "Quantization", "Wearable Sensors"],
      authors: ["Sample Researcher"],
      corresponding_author: "Sample Researcher",
      manuscript_type: "Original Research",
      manuscript_status: "Revision",
      target_journal_id: "j-bspc",
      target_journal_name: "Biomedical Signal Processing and Control",
      target_publisher: "Elsevier",
      journal_quartile: "Q1",
      indexing: ["Scopus", "Web of Science (SCIE)"],
      submission_date: "2026-10-12",
      manuscript_id_external: "DEMO-BSPC-26-0412",
      doi: null,
      publication_url: null,
      publication_date: null,
      apc_amount: 0,
      currency: "USD",
      version: 2,
      revision_history: [
        { version: 1, date: "2026-10-12", summary: "Initial submission draft (Sample)" },
        { version: 2, date: "2026-12-05", summary: "Added ablation table for walking vs jogging windows" },
      ],
      reviewer_comments: [
        {
          id: "rc-1",
          reviewer: "Reviewer 1",
          round: 1,
          severity: "Major",
          comment: "Report peak SRAM usage and inference energy per 4-second frame on target hardware rather than MAC count alone.",
          status: "Open",
        },
        {
          id: "rc-2",
          reviewer: "Reviewer 2",
          round: 1,
          severity: "Minor",
          comment: "Clarify window overlap stride in Section 3.2.",
          status: "Addressed",
        },
      ],
      response_to_reviewer: "We thank Reviewer 1 and Reviewer 2. Peak SRAM measurements from ARM CMSIS-NN profiling are being added to Table 3.",
      submission_checklist: [
        { id: "chk-1", label: "Verify author ORCID and affiliation order", checked: true },
        { id: "chk-2", label: "Check all figure resolutions >= 300 DPI", checked: true },
        { id: "chk-3", label: "Complete response-to-reviewer point-by-point matrix", checked: false },
      ],
      is_demo: 1,
    },
    {
      id: "ms-02",
      project_id: "proj-agent-sec",
      title: "[DEMO] Taint-Aware Capability Gates Against Indirect Prompt Injection in Agentic Workflows",
      alternative_title: null,
      abstract: "This manuscript introduces a deterministic capability-token layer that isolates untrusted retrieved documents from state-changing tool calls in multi-step AI research agents.",
      keywords: ["Agentic AI", "Security", "Prompt Injection", "Tool Calling"],
      authors: ["Sample Researcher"],
      corresponding_author: "Sample Researcher",
      manuscript_type: "Original Research",
      manuscript_status: "Drafting",
      target_journal_id: "j-computers-security",
      target_journal_name: "Computers & Security",
      target_publisher: "Elsevier",
      journal_quartile: "Q1",
      indexing: ["Scopus", "Web of Science (SCIE)"],
      submission_date: null,
      manuscript_id_external: null,
      doi: null,
      publication_url: null,
      publication_date: null,
      apc_amount: 0,
      currency: "USD",
      version: 1,
      revision_history: [
        { version: 1, date: "2026-12-03", summary: "Methodology and threat model outline" },
      ],
      reviewer_comments: [],
      response_to_reviewer: "",
      submission_checklist: [
        { id: "chk-4", label: "Complete empirical evaluation across all 40 test cases", checked: false },
        { id: "chk-5", label: "Confirm target journal scope alignment", checked: true },
      ],
      is_demo: 1,
    },
    {
      id: "ms-03",
      project_id: "proj-ppg-tinyml",
      title: "[DEMO] Systematic Review of Embedded Signal Quality Indices for Ambulatory PPG",
      alternative_title: null,
      abstract: "A structured synthesis of lightweight signal quality assessment metrics suitable for battery-constrained wrist and upper-arm PPG devices.",
      keywords: ["PPG", "Signal Quality Index", "Systematic Review", "Wearables"],
      authors: ["Sample Researcher"],
      corresponding_author: "Sample Researcher",
      manuscript_type: "Review Article",
      manuscript_status: "Published",
      target_journal_id: "j-sensors-mdpi",
      target_journal_name: "Sensors",
      target_publisher: "MDPI",
      journal_quartile: "Q2",
      indexing: ["Scopus", "Web of Science (SCIE)"],
      submission_date: "2025-08-14",
      manuscript_id_external: "DEMO-SENSORS-25-8810",
      doi: "10.0000/demo.researchos.2025.001",
      publication_url: "https://example.org/demo-paper-placeholder",
      publication_date: "2025-11-20",
      apc_amount: 2600,
      currency: "CHF",
      version: 3,
      revision_history: [
        { version: 1, date: "2025-08-14", summary: "Initial submission (Sample)" },
        { version: 2, date: "2025-09-28", summary: "Minor revision addressing PRISMA flowchart" },
        { version: 3, date: "2025-11-20", summary: "Camera-ready sample record" },
      ],
      reviewer_comments: [],
      response_to_reviewer: "",
      submission_checklist: [],
      is_demo: 1,
    },
  ];

  const insertManuscript = db.prepare(
    `INSERT OR REPLACE INTO manuscripts (
      id, project_id, title, alternative_title, abstract, keywords, authors, corresponding_author,
      manuscript_type, manuscript_status, target_journal_id, target_journal_name, target_publisher,
      journal_quartile, indexing, submission_date, manuscript_id_external, doi, publication_url,
      publication_date, apc_amount, currency, version, revision_history, reviewer_comments,
      response_to_reviewer, submission_checklist, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const m of manuscripts) {
    insertManuscript.run(
      m.id, m.project_id, m.title, m.alternative_title, m.abstract,
      JSON.stringify(m.keywords), JSON.stringify(m.authors), m.corresponding_author,
      m.manuscript_type, m.manuscript_status, m.target_journal_id, m.target_journal_name,
      m.target_publisher, m.journal_quartile, JSON.stringify(m.indexing), m.submission_date,
      m.manuscript_id_external, m.doi, m.publication_url, m.publication_date, m.apc_amount,
      m.currency, m.version, JSON.stringify(m.revision_history), JSON.stringify(m.reviewer_comments),
      m.response_to_reviewer, JSON.stringify(m.submission_checklist), m.is_demo, now, now
    );
  }

  // Submissions & historical events
  db.prepare(
    `INSERT OR REPLACE INTO submissions (
      id, manuscript_id, journal_id, journal_name, submission_round, manuscript_id_external,
      submission_date, current_status, decision_date, revision_deadline, notes, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "sub-01", "ms-01", "j-bspc", "Biomedical Signal Processing and Control", 1,
    "DEMO-BSPC-26-0412", "2026-10-12", "Revision", "2026-11-28", "2026-12-28",
    "Major revision requested on hardware memory profiling (Sample tracking entry).", 1, now, now
  );

  db.prepare(
    `INSERT OR REPLACE INTO submissions (
      id, manuscript_id, journal_id, journal_name, submission_round, manuscript_id_external,
      submission_date, current_status, decision_date, revision_deadline, notes, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "sub-02", "ms-03", "j-sensors-mdpi", "Sensors", 1,
    "DEMO-SENSORS-25-8810", "2025-08-14", "Published", "2025-10-25", null,
    "Completed sample publication lifecycle.", 1, now, now
  );

  const events = [
    ["ev-1", "sub-01", "Initial Submission", null, "Submitted", "2026-10-12", "Submitted initial manuscript PDF and source archive."],
    ["ev-2", "sub-01", "Editorial Screening", "Submitted", "Under Review", "2026-10-24", "Passed technical check and assigned to 2 peer reviewers."],
    ["ev-3", "sub-01", "Editorial Decision", "Under Review", "Revision", "2026-11-28", "Major Revision invited; 30-day window until 2026-12-28."],
    ["ev-4", "sub-02", "Initial Submission", null, "Submitted", "2025-08-14", "Submitted review manuscript."],
    ["ev-5", "sub-02", "Editorial Decision", "Submitted", "Accepted", "2025-10-25", "Accepted after minor PRISMA formatting revision."],
    ["ev-6", "sub-02", "Publication", "Accepted", "Published", "2025-11-20", "Published online (Sample placeholder record)."],
  ];

  const insertEvent = db.prepare(
    `INSERT OR REPLACE INTO submission_events (
      id, submission_id, event_type, previous_status, new_status, event_date, description, attachment_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const e of events) {
    insertEvent.run(e[0], e[1], e[2], e[3], e[4], e[5], e[6], null, now);
  }

  // Datasets & Experiments
  db.prepare(
    `INSERT OR REPLACE INTO research_datasets (
      id, project_id, dataset_name, description, source, format, record_count,
      collection_method, collection_date, license, repository_url, privacy_level, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "ds-01", "proj-ppg-tinyml", "[DEMO] Upper-Arm Dual-Wavelength PPG Ambulatory Subset",
    "Synchronized red/IR PPG and 3-axis accelerometer frames recorded during rest, walking, and stair climbing.",
    "Internal Pilot Bench (Sample)", "CSV / Parquet", 12400,
    "Optical sensor bench acquisition at 100 Hz", "2026-07-15", "CC-BY-4.0", "", "Internal", 1, now
  );

  db.prepare(
    `INSERT OR REPLACE INTO experiments (
      id, project_id, dataset_id, experiment_code, experiment_name, model_name,
      configuration, training_parameters, metrics, results, notes, experiment_date, artifact_url, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "exp-01", "proj-ppg-tinyml", "ds-01", "EXP-01",
    "[DEMO] Int8 Depthwise Conv1D Artifact Filter Benchmark",
    "DW-Conv1D-Int8-v2",
    JSON.stringify({ quantization: "int8", target_mcu: "Cortex-M4", window_sec: "4s" }),
    JSON.stringify({ epochs: "60", lr: "0.001", optimizer: "AdamW" }),
    JSON.stringify({ f1_score: 0.91, sram_kb: 41.6, latency_ms: 11.4 }),
    "Int8 quantization preserved SQI classification within 0.8% of float32 baseline while fitting inside 42 KB SRAM.",
    "Sample benchmark record; verify memory profiling on hardware before final revision upload.",
    "2026-11-18", "", 1, now
  );

  // Intellectual Property Works
  const works = [
    {
      id: "ip-01",
      project_id: "proj-ppg-tinyml",
      title: "[DEMO] EdgePPG-SQI Embedded Inference Library",
      category: "Software / Computer Program",
      description: "C99 header-only library implementing quantized PPG signal quality classification for microcontrollers.",
      creators: ["Sample Researcher"],
      ownership: "Individual / University Shared",
      creation_date: "2026-08-20",
      registration_status: "Completed",
      registration_number: null,
      registration_date: null,
      certificate_url: null,
      commercialization_status: "Open Source Candidate",
      estimated_value: null,
      license: "Apache-2.0",
    },
    {
      id: "ip-02",
      project_id: "proj-agent-sec",
      title: "[DEMO] Taint-Gate Policy Schema Specification",
      category: "Copyright / Hak Cipta",
      description: "Technical specification and reference policy matrices for tool-calling capability isolation.",
      creators: ["Sample Researcher"],
      ownership: "Individual",
      creation_date: "2026-11-05",
      registration_status: "Development",
      registration_number: null,
      registration_date: null,
      certificate_url: null,
      commercialization_status: "None",
      estimated_value: null,
      license: "MIT",
    },
  ];

  const insertIp = db.prepare(
    `INSERT OR REPLACE INTO intellectual_properties (
      id, project_id, title, category, description, creators, ownership, creation_date,
      registration_status, registration_number, registration_date, certificate_url,
      commercialization_status, estimated_value, license, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const w of works) {
    insertIp.run(
      w.id, w.project_id, w.title, w.category, w.description, JSON.stringify(w.creators),
      w.ownership, w.creation_date, w.registration_status, w.registration_number,
      w.registration_date, w.certificate_url, w.commercialization_status, w.estimated_value,
      w.license, 1, now, now
    );
  }

  // Goals, Milestones, Tasks
  db.prepare(
    `INSERT OR REPLACE INTO research_goals (
      id, title, pillar, goal_type, target_value, current_value, start_date, target_date, status, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "goal-2027-q1", "[DEMO] Complete 2027 Q1-Q4 Peer-Reviewed Publication Pipeline",
    "Biomedical Edge AI & Agentic Security", "Publication", 3, 1, "2026-10-01", "2027-12-31", "Active", 1, now
  );

  const milestones = [
    ["ms-q1", "proj-ppg-tinyml", "goal-2027-q1", "Q1", "[DEMO] Submit Major Revision for Upper-Arm PPG Paper", "Finalize CMSIS-NN SRAM benchmark and upload response matrix.", "Revised Q1 Manuscript", "2026-12-11", "2026-12-28", "In Progress"],
    ["ms-q2", "proj-agent-sec", "goal-2027-q1", "Q2", "[DEMO] Complete 40-Case Prompt Injection Evaluation", "Run capability-gate ablation and draft Computers & Security submission.", "Security Manuscript", "2027-01-10", "2027-04-30", "Planned"],
    ["ms-q3", "proj-multimodal-2027", "goal-2027-q1", "Q3", "[DEMO] Pilot Multimodal PPG+IMU Acquisition Protocol", "Finalize sensor sync pipeline and ethics documentation.", "Pilot Dataset & Protocol", "2027-05-01", "2027-08-31", "Planned"],
    ["ms-q4", "proj-multimodal-2027", "goal-2027-q1", "Q4", "[DEMO] Draft Multimodal Drift Compensation Manuscript", "Analyze 72-hour posture drift curves and target IEEE IoT-J.", "New Research Manuscript", "2027-09-01", "2027-12-15", "Planned"],
  ];

  const insertMilestone = db.prepare(
    `INSERT OR REPLACE INTO roadmap_milestones (
      id, project_id, goal_id, quarter, title, description, expected_output,
      start_date, due_date, status, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ms of milestones) {
    insertMilestone.run(ms[0], ms[1], ms[2], ms[3], ms[4], ms[5], ms[6], ms[7], ms[8], ms[9], 1, now);
  }

  const tasks = [
    ["task-1", "proj-ppg-tinyml", "ms-01", "[DEMO] Add Cortex-M4 peak SRAM table to response-to-reviewer", "Address Reviewer 1 major comment before 28 Dec deadline.", "High", "In Progress", "2026-12-20"],
    ["task-2", "proj-agent-sec", "ms-02", "[DEMO] Run baseline vs taint-gate latency benchmark", "Capture p50 and p95 overhead across 40 test prompts.", "High", "Todo", "2026-12-29"],
    ["task-3", "proj-multimodal-2027", null, "[DEMO] Compare 3 candidate target journals for multimodal study", "Check Open Access APC waivers and scope overlap.", "Medium", "Todo", "2027-01-15"],
  ];

  const insertTask = db.prepare(
    `INSERT OR REPLACE INTO research_tasks (
      id, project_id, manuscript_id, title, description, priority, status, due_date, completed_at, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const t of tasks) {
    insertTask.run(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], null, 1, now);
  }

  // Notifications
  const notifications = [
    ["notif-1", "Revision deadline approaching", "[DEMO] Sub-50KB Int8 Convolutional Denoising revision is due 28 Dec 2026.", "Deadline", "ms-01", 0, "2026-12-28"],
    ["notif-2", "Verify journal metadata", "[DEMO] Sample journal records are partially verified; run live OpenAlex lookup before submission.", "Verification", "j-bspc", 0, "2026-12-15"],
  ];
  const insertNotif = db.prepare(
    `INSERT OR REPLACE INTO notifications (
      id, title, message, notification_type, related_entity, is_read, scheduled_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const n of notifications) {
    insertNotif.run(n[0], n[1], n[2], n[3], n[4], n[5], n[6], now);
  }

  // Documents
  db.prepare(
    `INSERT OR REPLACE INTO documents (
      id, project_id, manuscript_id, document_name, document_type, storage_path, version, extracted_text, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "doc-01", "proj-ppg-tinyml", "ms-01", "[DEMO] PPG_TinyML_Revision_Notes.txt", "Revision Notes",
    "local://demo/PPG_TinyML_Revision_Notes.txt", 1,
    "Reviewer 1 asked for exact SRAM profiling on Cortex-M4. Current DW-Conv1D-Int8-v2 measures 41.6 KB RAM and 11.4 ms latency per 4-second window.",
    1, now
  );
}
