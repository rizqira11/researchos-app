import type { Journal, JournalMatchResult, MatchingWeights } from "./types";

interface MatchInput {
  title: string;
  abstract: string;
  keywords: string[];
  methodology: string;
  articleType: string;
  desiredQuartile?: string;
  apcPreference?: "any" | "no-apc" | "under-2000" | "under-3500";
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let matches = 0;
  for (const token of a) {
    if (b.has(token)) matches += 1;
  }
  const denom = Math.min(a.size, Math.max(4, Math.ceil(b.size * 0.45)));
  return Math.min(1, matches / denom);
}

export function matchJournals(
  journals: Journal[],
  input: MatchInput,
  weights: MatchingWeights
): JournalMatchResult[] {
  const msTokens = tokenize(
    `${input.title} ${input.abstract} ${input.keywords.join(" ")}`
  );
  const methodTokens = tokenize(input.methodology);

  return journals
    .map((journal) => {
      const scopeTokens = tokenize(`${journal.journal_name} ${journal.scope}`);
      const jMethodTokens = tokenize(
        `${journal.methodologies.join(" ")} ${journal.scope}`
      );

      const scopeRatio = jaccardOverlap(msTokens, scopeTokens);
      const methodRatio =
        methodTokens.size === 0 ? 0.5 : jaccardOverlap(methodTokens, jMethodTokens);

      const articleMatch = journal.article_types.some(
        (t) => t.toLowerCase() === input.articleType.toLowerCase()
      )
        ? 1
        : journal.article_types.length > 0
        ? 0.45
        : 0.3;

      const audienceRatio = Math.min(1, scopeRatio * 0.85 + 0.15);

      // Publication requirements compatibility (APC & quartile preferences)
      let reqScore = 0.8;
      const fits: string[] = [];
      const mismatches: string[] = [];
      const requirementsToCheck: string[] = [];

      if (scopeRatio >= 0.35) {
        fits.push("High keyword overlap between manuscript abstract and journal scope.");
      } else if (scopeRatio >= 0.15) {
        fits.push("Partial topic overlap with journal aims and scope.");
      } else {
        mismatches.push("Low lexical overlap between manuscript terms and recorded journal scope.");
      }

      if (methodRatio >= 0.35) {
        fits.push("Manuscript methodology aligns with methods listed in journal profile.");
      } else {
        mismatches.push("Verify whether the journal accepts this specific experimental or analytical design.");
      }

      if (
        journal.article_types.some(
          (t) => t.toLowerCase() === input.articleType.toLowerCase()
        )
      ) {
        fits.push(`Accepts "${input.articleType}" manuscripts.`);
      } else {
        mismatches.push(`Confirm "${input.articleType}" eligibility on publisher author guidelines.`);
      }

      if (input.desiredQuartile && input.desiredQuartile !== "Any") {
        if (journal.quartile === input.desiredQuartile) {
          reqScore += 0.15;
          fits.push(`Matches target quartile (${journal.quartile}).`);
        } else {
          reqScore -= 0.25;
          mismatches.push(
            `Target quartile is ${input.desiredQuartile}, while recorded quartile is ${journal.quartile}.`
          );
        }
      }

      if (input.apcPreference && input.apcPreference !== "any") {
        if (input.apcPreference === "no-apc") {
          if (journal.access_model === "Subscription" || journal.apc === 0) {
            reqScore += 0.1;
            fits.push("Supports subscription/zero-APC path.");
          } else {
            reqScore -= 0.3;
            mismatches.push(
              `Recorded APC is ${journal.apc ?? "unspecified"} ${journal.apc_currency}.`
            );
          }
        } else if (input.apcPreference === "under-2000") {
          if (journal.apc !== null && journal.apc <= 2000) {
            fits.push(`APC (${journal.apc} ${journal.apc_currency}) is within budget.`);
          } else if (journal.apc !== null) {
            reqScore -= 0.25;
            mismatches.push(`APC (${journal.apc} ${journal.apc_currency}) exceeds 2,000 preference.`);
          }
        } else if (input.apcPreference === "under-3500") {
          if (journal.apc !== null && journal.apc <= 3500) {
            fits.push(`APC (${journal.apc} ${journal.apc_currency}) is under 3,500.`);
          } else if (journal.apc !== null) {
            reqScore -= 0.2;
            mismatches.push(`APC (${journal.apc} ${journal.apc_currency}) exceeds 3,500 preference.`);
          }
        }
      }

      if (journal.predatory_flag) {
        reqScore = 0;
        mismatches.unshift(
          journal.predatory_reason ||
            "Flagged for predatory or unverified publishing indicators."
        );
      }

      reqScore = Math.max(0, Math.min(1, reqScore));

      if (journal.verification_status !== "Verified") {
        requirementsToCheck.push(
          "Run live OpenAlex/Crossref verification or check Scopus/WoS master journal list directly."
        );
      }
      if (!journal.review_duration) {
        requirementsToCheck.push(
          "Review turnaround time is not verified in local metadata; check official journal homepage."
        );
      }
      if (journal.issn) {
        requirementsToCheck.push(`Confirm ISSN ${journal.issn} matches the publisher's submission portal.`);
      }

      const breakdown = {
        scope: Math.round(scopeRatio * weights.scope),
        methodology: Math.round(methodRatio * weights.methodology),
        articleType: Math.round(articleMatch * weights.articleType),
        audience: Math.round(audienceRatio * weights.audience),
        requirements: Math.round(reqScore * weights.requirements),
      };

      const total_score = Math.min(
        100,
        breakdown.scope +
          breakdown.methodology +
          breakdown.articleType +
          breakdown.audience +
          breakdown.requirements
      );

      return {
        journal,
        total_score,
        breakdown,
        fits,
        mismatches,
        requirements_to_check: requirementsToCheck,
        disclaimer:
          "Editorial scope match only. This score does not estimate peer-review acceptance probability.",
      };
    })
    .sort((a, b) => {
      if (a.journal.predatory_flag !== b.journal.predatory_flag) {
        return a.journal.predatory_flag ? 1 : -1;
      }
      return b.total_score - a.total_score;
    });
}
