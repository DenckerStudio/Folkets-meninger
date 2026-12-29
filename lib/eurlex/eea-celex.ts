/** Map EØS/EU-referanser (f.eks. 2016/679) til mulige CELEX-id-er. */
export function eeaReferenceToCelexCandidates(reference: string): string[] {
  const trimmed = reference.trim();
  const direct = trimmed.match(/\b(3\d{4}[RL]\d{4})\b/i);
  if (direct?.[1]) return [direct[1].toUpperCase()];

  const slash = trimmed.match(/\b(20\d{2})\/(\d{1,4})\b/);
  if (!slash) return [];
  const year = slash[1];
  const num = slash[2]?.padStart(4, '0');
  if (!year || !num) return [];
  return [`3${year}R${num}`, `3${year}L${num}`];
}

export function eurLexCelexUrl(celex: string): string {
  return `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${encodeURIComponent(celex)}`;
}