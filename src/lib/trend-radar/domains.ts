export type TrendDomainId =
  | "information-systems"
  | "ai-ml"
  | "data-science"
  | "iot-edge"
  | "digital-health"
  | "defensive-security"
  | "digital-forensics"
  | "it-governance";

export interface TrendDomainConfig {
  id: TrendDomainId;
  label: string;
  shortLabel: string;
  description: string;
  githubQuery: string;
  hnQuery: string;
  academicKeywords: string[];
  targetVenues: string[];
  typicalBaselines: string[];
  typicalCompute: string;
}

export const TREND_DOMAINS: readonly TrendDomainConfig[] = [
  {
    id: "information-systems",
    label: "Sistem Informasi",
    shortLabel: "SI",
    description: "Arsitektur aplikasi enterprise, alur kerja sociotechnical, adopsi sistem & evaluasi keputusan.",
    githubQuery: "workflow automation",
    hnQuery: "enterprise workflow",
    academicKeywords: ["information systems", "enterprise workflow", "decision support", "socio-technical"],
    targetVenues: ["EJIS", "Information & Management", "Decision Support Systems", "JITEKI", "RESTI"],
    typicalBaselines: ["Alur kerja manual/rule-based", "Arsitektur monolitik standar", "Model TAM/UTAUT klasik"],
    typicalCompute: "CPU standar / server ringan (biaya rendah)",
  },
  {
    id: "ai-ml",
    label: "AI & Machine Learning",
    shortLabel: "AI/ML",
    description: "Model ringkas, agentic workflows, evaluasi LLM, kalibrasi, dan pembelajaran efisien.",
    githubQuery: "llm evaluation benchmark",
    hnQuery: "LLM evaluation",
    academicKeywords: ["machine learning", "language model", "agent evaluation", "model calibration"],
    targetVenues: ["PeerJ Computer Science", "IEEE Access", "Knowledge-Based Systems", "Expert Systems with Applications"],
    typicalBaselines: ["Baseline zero-shot/few-shot standar", "Model open-weights ukuran serupa", "Heuristik tanpa agen"],
    typicalCompute: "1 GPU konsumer / Colab Pro / API open-weights hemat",
  },
  {
    id: "data-science",
    label: "Data Science",
    shortLabel: "Data Science",
    description: "Kualitas data, data sintetis, analitik tabular, kausalitas, dan observabilitas pipeline data.",
    githubQuery: "synthetic tabular data",
    hnQuery: "synthetic data",
    academicKeywords: ["tabular data", "data quality", "synthetic data", "causal inference"],
    targetVenues: ["Scientific Data", "Data in Brief", "Data (MDPI)", "EPJ Data Science"],
    typicalBaselines: ["XGBoost / LightGBM standar", "Imputasi & validasi skema konvensional", "Sampling acak"],
    typicalCompute: "CPU multi-core / 1 GPU ringan (16–32 GB RAM)",
  },
  {
    id: "iot-edge",
    label: "IoT & Edge Computing",
    shortLabel: "IoT/Edge",
    description: "TinyML, inferensi perangkat terbatas, telemetri sensor hemat energi, dan protokol edge.",
    githubQuery: "tinyml edge inference",
    hnQuery: "TinyML",
    academicKeywords: ["edge computing", "TinyML", "embedded inference", "IoT telemetry"],
    targetVenues: ["IEEE IoT Journal", "Pervasive and Mobile Computing", "SoftwareX", "IEEE TIM"],
    typicalBaselines: ["Inferensi cloud penuh", "Model FP32 tanpa kuantisasi", "Sampling tetap tanpa adaptasi"],
    typicalCompute: "Laptop + mikrokontroler/SBC murah (ESP32 / Raspberry Pi)",
  },
  {
    id: "digital-health",
    label: "Kesehatan Digital",
    shortLabel: "Kesehatan Digital",
    description: "Sensor kesehatan wearable, FHIR/interoperabilitas klinis, triase digital, dan keadilan data medis.",
    githubQuery: "wearable health fhir",
    hnQuery: "digital health FHIR",
    academicKeywords: ["digital health", "wearable health", "clinical decision support", "health informatics"],
    targetVenues: ["Journal of Healthcare Informatics Research", "IEEE JBHI", "JMIR", "Informatics in Medicine Unlocked"],
    typicalBaselines: ["Aturan ambang klinis standar", "Pipeline pemrosesan sinyal klasik", "Skor risiko konvensional"],
    typicalCompute: "CPU/1 GPU sedang + dataset publik terdeidentifikasi",
  },
  {
    id: "defensive-security",
    label: "Keamanan Defensif",
    shortLabel: "Keamanan Defensif",
    description: "Deteksi intrusi, eBPF telemetry, supply-chain security, hardening aplikasi, dan deteksi penyalahgunaan AI.",
    githubQuery: "ebpf security",
    hnQuery: "eBPF security",
    academicKeywords: ["intrusion detection", "defensive security", "software supply chain", "eBPF telemetry"],
    targetVenues: ["Computers & Security", "Journal of Information Security and Applications", "IEEE TNSM", "CommIT"],
    typicalBaselines: ["Aturan WAF/IDS berbasis signature (Suricata/ModSecurity)", "Pemindai SAST standar", "Deteksi anomali statis"],
    typicalCompute: "Sandbox lokal / Docker / VM tunggal (biaya rendah)",
  },
  {
    id: "digital-forensics",
    label: "Forensik Digital",
    shortLabel: "Forensik Digital",
    description: "Triase artefak log, korelasi jaringan/cloud, atribusi insiden, dan rantai bukti yang dapat diaudit.",
    githubQuery: "digital forensics triage",
    hnQuery: "digital forensics",
    academicKeywords: ["digital forensics", "incident response", "log correlation", "artifact triage"],
    targetVenues: ["Forensic Science International: Digital Investigation", "JNTETI", "JITEKI", "RESTI"],
    typicalBaselines: ["Parsing log manual/grep", "Korelasi SIEM berbasis aturan statis", "Timeline forensik konvensional"],
    typicalCompute: "CPU standar + koleksi log/PCAP sandbox publik",
  },
  {
    id: "it-governance",
    label: "Tata Kelola TI",
    shortLabel: "Tata Kelola TI",
    description: "Tata kelola AI, audit kepatuhan otomatis, manajemen risiko TI, dan kerangka COBIT/ISO/NIST.",
    githubQuery: "ai governance compliance",
    hnQuery: "AI governance",
    academicKeywords: ["IT governance", "AI governance", "compliance automation", "risk management"],
    targetVenues: ["Information Systems Management", "Computer Law & Security Review", "ISITDI", "Register"],
    typicalBaselines: ["Audit checklist manual (COBIT/ISO 27001)", "Kebijakan statis tanpa verifikasi otomatis"],
    typicalCompute: "CPU standar / studi dokumen & prototipe policy-as-code",
  },
];

export const TREND_DOMAIN_MAP: Record<TrendDomainId, TrendDomainConfig> = Object.fromEntries(
  TREND_DOMAINS.map((d) => [d.id, d])
) as Record<TrendDomainId, TrendDomainConfig>;

export const DEFAULT_TREND_WEIGHTS = {
  novelty: 25,
  fieldRelevance: 20,
  dataAvailability: 15,
  experimentalFeasibility: 15,
  publicationPotential: 15,
  timeCost: 10,
} as const;

export type TrendWeights = {
  novelty: number;
  fieldRelevance: number;
  dataAvailability: number;
  experimentalFeasibility: number;
  publicationPotential: number;
  timeCost: number;
};

export function isTrendDomainId(value: string): value is TrendDomainId {
  return value in TREND_DOMAIN_MAP;
}
