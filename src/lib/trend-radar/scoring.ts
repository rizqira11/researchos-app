import {
  DEFAULT_TREND_WEIGHTS,
  TREND_DOMAIN_MAP,
  type TrendDomainId,
  type TrendWeights,
} from "./domains";

export interface CommunitySignal {
  id: string;
  source: "GitHub" | "Hacker News";
  domainId: TrendDomainId;
  title: string;
  summary: string;
  url: string;
  discussionUrl?: string;
  publishedAt: string; // ISO date YYYY-MM-DD or full ISO
  growthEvidence: string;
  popularityMetric: number; // stars (GitHub) or points (HN)
  secondaryMetric: number; // forks (GitHub) or comments (HN)
  topics: string[];
  queryTerms: string;
  isPublicCodeOrDataset: boolean;
}

export interface AcademicPaperRef {
  source: "OpenAlex" | "arXiv";
  title: string;
  url: string;
  publishedAt: string;
  venue: string;
  citations: number;
}

export interface AcademicCrossCheck {
  queryUsed: string;
  openAlexCount: number;
  arxivCount: number;
  recentPapers: AcademicPaperRef[];
  sourceStatus: {
    openAlex: "live" | "unavailable";
    arxiv: "live" | "unavailable";
  };
}

export interface PortfolioItemLite {
  id: string;
  type: "project" | "manuscript";
  title: string;
  keywords: string[];
}

export interface SimilarityWarning {
  level: "none" | "low" | "moderate" | "high";
  overlapScore: number; // 0..100
  matchedTitle: string | null;
  matchedType: "project" | "manuscript" | null;
  note: string;
}

export interface ScoreBreakdown {
  novelty: number;
  fieldRelevance: number;
  dataAvailability: number;
  experimentalFeasibility: number;
  publicationPotential: number;
  timeCost: number;
}

export interface TrendOpportunity {
  id: string;
  domainId: TrendDomainId;
  domainLabel: string;
  title: string;
  primarySource: {
    name: "GitHub" | "Hacker News";
    url: string;
    discussionUrl?: string;
    publishedAt: string;
    growthEvidence: string;
  };
  academicCrossCheck: {
    openAlexCount: number;
    arxivCount: number;
    recentPapers: AcademicPaperRef[];
  };
  /** Explicitly separates community/developer popularity from hypothesized research gap. */
  popularityVsGap: {
    popularitySummary: string;
    researchGapHypothesis: string;
    verificationCaveat: string;
  };
  researchQuestion: string;
  proposedMethod: string;
  dataRequirements: string;
  baselines: string[];
  feasibility: {
    time: string;
    cost: string;
    compute: string;
  };
  publicationPotential: string;
  similarityWarning: SimilarityWarning;
  scores: ScoreBreakdown;
  weights: TrendWeights;
  totalScore: number;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "using", "based", "into", "over", "that",
  "this", "your", "their", "about", "across", "under", "toward", "towards", "study",
  "system", "systems", "analysis", "approach", "method", "framework", "model",
  "models", "data", "open", "source", "tool", "tools", "show", "hn", "new", "via",
  "dan", "yang", "untuk", "pada", "dari", "dengan", "dalam", "berbasis", "sebuah",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

/**
 * Computes local-only similarity warning against the researcher's existing
 * projects and manuscripts. Never used as a selection filter — only surfaces
 * overlap warnings so the researcher avoids redundant or self-overlapping work.
 */
export function computeLocalSimilarityWarning(
  candidateText: string,
  portfolio: PortfolioItemLite[]
): SimilarityWarning {
  const candTokens = new Set(tokenize(candidateText));
  if (candTokens.size === 0 || portfolio.length === 0) {
    return {
      level: "none",
      overlapScore: 0,
      matchedTitle: null,
      matchedType: null,
      note: "Tidak ada kemiripan signifikan dengan portofolio lokal; peluang topik baru di bidang Anda.",
    };
  }

  let bestScore = 0;
  let bestItem: PortfolioItemLite | null = null;

  for (const item of portfolio) {
    const itemTokens = new Set(tokenize(`${item.title} ${item.keywords.join(" ")}`));
    if (itemTokens.size === 0) continue;
    let intersection = 0;
    for (const tok of candTokens) {
      if (itemTokens.has(tok)) intersection += 1;
    }
    const union = candTokens.size + itemTokens.size - intersection;
    const jaccard = union > 0 ? intersection / union : 0;
    // Also consider containment relative to the smaller token set so short signal titles catch real overlap
    const containment = intersection / Math.min(candTokens.size, itemTokens.size);
    const combined = Math.round((jaccard * 0.6 + containment * 0.4) * 100);
    if (combined > bestScore) {
      bestScore = combined;
      bestItem = item;
    }
  }

  if (!bestItem || bestScore < 18) {
    return {
      level: "none",
      overlapScore: bestScore,
      matchedTitle: null,
      matchedType: null,
      note: "Belum terdeteksi tumpang tindih dengan proyek atau naskah lama Anda.",
    };
  }
  if (bestScore < 35) {
    return {
      level: "low",
      overlapScore: bestScore,
      matchedTitle: bestItem.title,
      matchedType: bestItem.type,
      note: `Kemiripan ringan (${bestScore}%) dengan ${bestItem.type === "project" ? "proyek" : "naskah"} "${bestItem.title}". Tetap layak sebagai arah baru.`,
    };
  }
  if (bestScore < 55) {
    return {
      level: "moderate",
      overlapScore: bestScore,
      matchedTitle: bestItem.title,
      matchedType: bestItem.type,
      note: `Perhatian: kemiripan sedang (${bestScore}%) dengan ${bestItem.type === "project" ? "proyek" : "naskah"} "${bestItem.title}". Pastikan kebaruan sudut pandang berbeda.`,
    };
  }
  return {
    level: "high",
    overlapScore: bestScore,
    matchedTitle: bestItem.title,
    matchedType: bestItem.type,
    note: `Peringatan tumpang tindih tinggi (${bestScore}%) dengan ${bestItem.type === "project" ? "proyek" : "naskah"} "${bestItem.title}". Periksa apakah ini perluasan atau duplikasi.`,
  };
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function calculateWeightedTotal(
  scores: ScoreBreakdown,
  weights: TrendWeights = DEFAULT_TREND_WEIGHTS
): number {
  const sumWeights =
    weights.novelty +
    weights.fieldRelevance +
    weights.dataAvailability +
    weights.experimentalFeasibility +
    weights.publicationPotential +
    weights.timeCost;
  if (sumWeights <= 0) return 0;

  const weighted =
    scores.novelty * weights.novelty +
    scores.fieldRelevance * weights.fieldRelevance +
    scores.dataAvailability * weights.dataAvailability +
    scores.experimentalFeasibility * weights.experimentalFeasibility +
    scores.publicationPotential * weights.publicationPotential +
    scores.timeCost * weights.timeCost;

  return Math.round(weighted / sumWeights);
}

/**
 * Synthesizes a structured Research Trend Opportunity from a real community signal
 * (GitHub or Hacker News) + academic cross-check (OpenAlex + arXiv) + local similarity warning.
 */
export function buildTrendOpportunity(
  signal: CommunitySignal,
  academic: AcademicCrossCheck,
  portfolio: PortfolioItemLite[],
  weights: TrendWeights = DEFAULT_TREND_WEIGHTS
): TrendOpportunity {
  const domain = TREND_DOMAIN_MAP[signal.domainId];
  const totalPapers = academic.openAlexCount + academic.arxivCount;

  // 1. Novelty (25%): strong community momentum + low-to-moderate peer-reviewed saturation
  const momentumBoost =
    signal.source === "GitHub"
      ? Math.min(25, Math.log10(Math.max(10, signal.popularityMetric)) * 8)
      : Math.min(25, Math.log10(Math.max(10, signal.popularityMetric)) * 9);
  const saturationPenalty =
    totalPapers === 0 ? 0 : totalPapers <= 5 ? 6 : totalPapers <= 15 ? 16 : 28;
  const novelty = clamp(72 + momentumBoost - saturationPenalty, 35, 96);

  // 2. Field relevance (20%): domain keyword alignment (independent of old projects!)
  const combinedLower = `${signal.title} ${signal.summary} ${signal.topics.join(" ")}`.toLowerCase();
  const keywordHits = domain.academicKeywords.filter((kw) =>
    kw.split(" ").some((part) => part.length > 3 && combinedLower.includes(part.toLowerCase()))
  ).length;
  const fieldRelevance = clamp(70 + keywordHits * 7, 65, 96);

  // 3. Data availability (15%): public code/benchmark/dataset signal
  const hasDataCue = /dataset|benchmark|corpus|log|telemetry|open-source|eval|trace|fhir/i.test(
    combinedLower
  );
  const dataAvailability = clamp(
    (signal.isPublicCodeOrDataset ? 74 : 58) + (hasDataCue ? 14 : 0) + (academic.recentPapers.length > 0 ? 6 : 0),
    45,
    95
  );

  // 4. Experimental feasibility (15%): higher when reproducible open repo or clear benchmark exists
  const experimentalFeasibility = clamp(
    (signal.source === "GitHub" ? 78 : 66) + (hasDataCue ? 10 : 0),
    50,
    94
  );

  // 5. Publication potential (15%): sweet spot where academic interest exists (preprints/papers) but not oversaturated
  const publicationPotentialScore = clamp(
    totalPapers === 0
      ? 72
      : totalPapers <= 10
        ? 86
        : totalPapers <= 25
          ? 78
          : 64,
    50,
    92
  );

  // 6. Time/cost feasibility (10%): penalize signals implying massive training clusters
  const heavyComputeCue = /pretrain|100b|70b|cluster|h100|supercomputer|foundation model/i.test(
    combinedLower
  );
  const timeCost = clamp(heavyComputeCue ? 52 : signal.source === "GitHub" ? 82 : 76, 40, 92);

  const scores: ScoreBreakdown = {
    novelty,
    fieldRelevance,
    dataAvailability,
    experimentalFeasibility,
    publicationPotential: publicationPotentialScore,
    timeCost,
  };
  const totalScore = calculateWeightedTotal(scores, weights);

  // Explicit separation: Popularity vs Hypothesized Research Gap
  const popularitySummary =
    signal.source === "GitHub"
      ? `Popularitas praktisi (GitHub): ${signal.growthEvidence} sejak ${signal.publishedAt}. Ini menunjukkan adopsi/minat implementasi, bukan otomatis bukti celah ilmiah.`
      : `Popularitas diskusi komunitas (Hacker News): ${signal.growthEvidence} pada ${signal.publishedAt}. Ramainya diskusi menandakan masalah nyata di lapangan, bukan jaminan kebaruan akademik.`;

  const researchGapHypothesis =
    totalPapers === 0
      ? `Dugaan celah riset (awal): belum ditemukan publikasi terbaru yang cocok langsung pada kueri "${academic.queryUsed}" di OpenAlex/arXiv. Berpotensi jadi studi empiris pertama atau benchmark awal, namun perlu cek literatur dengan sinonim lain.`
      : academic.arxivCount > academic.openAlexCount
        ? `Dugaan celah riset: preprint arXiv (${academic.arxivCount}) mulai muncul lebih cepat dibanding publikasi terindeks OpenAlex (${academic.openAlexCount}). Ada peluang evaluasi independen, reproduksibilitas, atau validasi konteks nyata.`
        : `Dugaan celah riset: sudah ada ${academic.openAlexCount} publikasi OpenAlex dan ${academic.arxivCount} preprint arXiv terkait. Peluang bukan di konsep dasar, melainkan pada audit keterbatasan implementasi, efisiensi, atau perbandingan sistematis terhadap baseline standar.`;

  const shortTopic = signal.title.length > 90 ? `${signal.title.slice(0, 87)}...` : signal.title;

  const researchQuestion =
    `Bagaimana kinerja, keandalan, dan trade-off praktis pendekatan "${shortTopic}" pada domain ${domain.label} dibandingkan metode pembanding standar dalam skenario evaluasi yang dapat direproduksi?`;

  const proposedMethod =
    signal.source === "GitHub"
      ? `Audit empiris & eksperimen terkontrol terhadap artefak/pola "${shortTopic}": bangun protokol evaluasi terstandar, uji ablasi/stres pada skenario realistis ${domain.label}, lalu ukur metrik akurasi, latensi, dan kegagalan.`
      : `Studi empiris berbasis masalah komunitas "${shortTopic}": formulasikan taksonomi kegagalan atau prototipe ringkas pada ${domain.label}, kemudian evaluasi komparatif terhadap baseline yang sudah mapan.`;

  const dataRequirements =
    signal.source === "GitHub"
      ? `Repositori publik terkait (${signal.url}) + dataset benchmark publik / log sintetis terkontrol di domain ${domain.label} (tanpa mengirim data privat).`
      : `Dataset publik terbuka atau jejak simulasi terkontrol yang merepresentasikan kasus "${shortTopic}" di domain ${domain.label}.`;

  const feasibility = {
    time: heavyComputeCue ? "3–5 bulan (butuh pembatasan ruang lingkup/model kecil)" : "6–10 minggu untuk eksperimen awal & draf naskah",
    cost: heavyComputeCue ? "Sedang (butuh kredit GPU jika skala penuh; bisa ditekan dengan subset)" : "Rendah (sumber & alat terbuka)",
    compute: domain.typicalCompute,
  };

  const publicationPotential = `Target potensial: ${domain.targetVenues.slice(0, 3).join(", ")}. Cocok sebagai artikel evaluasi empiris, benchmark, atau metode terapan.`;

  const similarityWarning = computeLocalSimilarityWarning(
    `${signal.title} ${signal.summary} ${signal.topics.join(" ")}`,
    portfolio
  );

  return {
    id: signal.id,
    domainId: signal.domainId,
    domainLabel: domain.label,
    title: signal.title,
    primarySource: {
      name: signal.source,
      url: signal.url,
      discussionUrl: signal.discussionUrl,
      publishedAt: signal.publishedAt,
      growthEvidence: signal.growthEvidence,
    },
    academicCrossCheck: {
      openAlexCount: academic.openAlexCount,
      arxivCount: academic.arxivCount,
      recentPapers: academic.recentPapers,
    },
    popularityVsGap: {
      popularitySummary,
      researchGapHypothesis,
      verificationCaveat:
        "Dugaan celah riset ini berbasis kueri publik otomatis; verifikasi manual terhadap literatur penuh tetap wajib sebelum menentukan topik riset.",
    },
    researchQuestion,
    proposedMethod,
    dataRequirements,
    baselines: domain.typicalBaselines,
    feasibility,
    publicationPotential,
    similarityWarning,
    scores,
    weights,
    totalScore,
  };
}
