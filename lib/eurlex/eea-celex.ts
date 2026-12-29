const EU_HREF_CELEX_RE = /(?:^|[^\w])(3\d{4}[rl]\d{4})(?:[^\w]|$)/i;

/** Map EØS/EU-referanser til mulige CELEX-id-er. Norsk ELI alene gir ikke CELEX. */
export function eeaReferenceToCelexCandidates(reference: string): string[] {
  const trimmed = reference.trim();
  const direct = trimmed.match(/\b(3\d{4}[RL]\d{4})\b/i);
  if (direct?.[1]) return [direct[1].toUpperCase()];

  const euHref = trimmed.match(/\beu\/(3\d{4}[rl]\d{4})\b/i);
  if (euHref?.[1]) return [euHref[1].toUpperCase()];

  if (/^\/eli\/(lov|forskrift)\//i.test(trimmed)) {
    return [];
  }

  const slash = trimmed.match(/\b(20\d{2})\/(\d{1,4})\b/);
  if (!slash) return [];
  const year = slash[1];
  const num = slash[2]?.padStart(4, '0');
  if (!year || !num) return [];
  return [`3${year}R${num}`, `3${year}L${num}`];
}

export function extractEuCelexFromLovdataHtml(html: string): string[] {
  const found = new Set<string>();
  for (const m of html.matchAll(/\beu\/(3\d{4}[rl]\d{4})\b/gi)) {
    if (m[1]) found.add(m[1].toUpperCase());
  }
  for (const m of html.matchAll(/\b(3\d{4}[RL]\d{4})\b/g)) {
    if (m[1]) found.add(m[1].toUpperCase());
  }
  for (const m of html.matchAll(/href=["'][^"']*?\/(3\d{4}[rl]\d{4})/gi)) {
    const sub = m[0].match(EU_HREF_CELEX_RE);
    if (sub?.[1]) found.add(sub[1].toUpperCase());
  }
  return [...found];
}

export function eurLexCelexUrl(celex: string): string {
  return `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${encodeURIComponent(celex)}`;
}