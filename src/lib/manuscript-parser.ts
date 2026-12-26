export interface ParsedManuscriptMetadata {
  title: string;
  authors: string[];
  abstract: string;
  keywords: string[];
}

function cleanLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function parseManuscriptText(rawText: string): ParsedManuscriptMetadata {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ");

  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Locate Abstract heading
  const abstractIdx = lines.findIndex((l) =>
    /^(abstract|summary|abstrak)\b[\s:—–-]*/i.test(l)
  );

  // Locate Keywords / Index Terms
  const keywordsIdx = lines.findIndex((l) =>
    /^(keywords|index terms|key words|kata kunci)\b[\s:—–-]*/i.test(l)
  );

  // Locate Introduction heading
  const introIdx = lines.findIndex(
    (l, idx) =>
      idx > Math.max(0, abstractIdx) &&
      /^(1\.?\s+introduction|i\.?\s+introduction|introduction|pendahuluan)\b/i.test(l)
  );

  // 1. Extract Abstract
  let abstract = "";
  if (abstractIdx !== -1) {
    const firstLineRemainder = lines[abstractIdx]
      .replace(/^(abstract|summary|abstrak)\b[\s:—–-]*/i, "")
      .trim();

    const endCandidates = [keywordsIdx, introIdx].filter((i) => i > abstractIdx);
    const endIdx =
      endCandidates.length > 0
        ? Math.min(...endCandidates)
        : Math.min(lines.length, abstractIdx + 18);

    const bodyLines = lines.slice(abstractIdx + 1, endIdx);
    abstract = cleanLine([firstLineRemainder, ...bodyLines].filter(Boolean).join(" "));
    if (abstract.length > 2600) {
      abstract = abstract.slice(0, 2600).trim();
    }
  }

  // 2. Extract Keywords
  let keywords: string[] = [];
  if (keywordsIdx !== -1) {
    const kwLine = lines[keywordsIdx]
      .replace(/^(keywords|index terms|key words|kata kunci)\b[\s:—–-]*/i, "")
      .trim();
    const nextLine =
      !kwLine && lines[keywordsIdx + 1] ? lines[keywordsIdx + 1].trim() : "";
    const combinedKw = kwLine || nextLine;
    keywords = combinedKw
      .split(/[;,·•]+/)
      .map((k) => k.replace(/\.$/, "").trim())
      .filter((k) => k.length >= 2 && k.length <= 60)
      .slice(0, 10);
  }

  // 3. Extract Title & Authors from lines preceding Abstract
  const headerSliceEnd =
    abstractIdx > 0 ? abstractIdx : Math.min(lines.length, 10);
  const headerLines = lines.slice(0, headerSliceEnd).filter((l) => {
    // Skip common journal running headers / DOI / preprint stamps
    if (/^(arxiv:|doi:|http|preprint|vol\.|volume|issn|received|accepted|copyright|©)/i.test(l)) {
      return false;
    }
    if (l.length < 3) return false;
    return true;
  });

  // Title is usually the first 1-2 lines before author/affiliation/email lines
  const titleParts: string[] = [];
  let cursor = 0;
  for (; cursor < Math.min(headerLines.length, 3); cursor++) {
    const line = headerLines[cursor];
    // Stop title if line looks like email, affiliation, or comma-separated author list with numbers
    if (
      /@/.test(line) ||
      /\b(university|universitas|institute|institut|department|faculty|school of|laboratory)\b/i.test(
        line
      )
    ) {
      break;
    }
    if (cursor > 0 && (/,/.test(line) || /\d/.test(line) || line.length < 30)) {
      // Likely author line
      if (titleParts.join(" ").length >= 25) break;
    }
    titleParts.push(line);
    if (titleParts.join(" ").length >= 90) {
      cursor += 1;
      break;
    }
  }
  const title = cleanLine(titleParts.join(" "));

  // Remaining lines before Abstract & before affiliation/email lines are author candidates
  const authorLines: string[] = [];
  for (let i = cursor; i < headerLines.length; i++) {
    const line = headerLines[i];
    if (
      /@/.test(line) ||
      /\b(university|universitas|institute|institut|department|faculty|school of|correspondence|orcid|indonesia|usa|uk|china|japan|germany)\b/i.test(
        line
      )
    ) {
      continue;
    }
    if (line.length <= 120) {
      authorLines.push(line);
    }
    if (authorLines.length >= 3) break;
  }

  const authors = authorLines
    .join(", ")
    .replace(/[*†‡§¶0-9]+/g, "")
    .replace(/\band\b/gi, ",")
    .split(/[,;]+/)
    .map((a) => cleanLine(a))
    .filter((a) => {
      const words = a.split(" ");
      return a.length >= 3 && a.length <= 50 && words.length >= 2 && words.length <= 5;
    })
    .slice(0, 12);

  return {
    title,
    authors,
    abstract,
    keywords,
  };
}
