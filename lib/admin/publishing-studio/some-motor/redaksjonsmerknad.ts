/** Delte mønstre for redaksjonell slette-blokk i blogg og SoMe. */

export const REDAKSJONSMERKNAD_MARKERS = [
  /\bre(?:d)?aksjonsmerknad\b/i,
  /slett hele denne blokken før publisering/i,
  /gjenstående stilmerknader/i,
  /\bseksjon\s+\d+\s*:/i,
] as const;

export function textContainsRedaksjonsmerknad(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return REDAKSJONSMERKNAD_MARKERS.some((re) => re.test(t));
}

export function recordContainsRedaksjonsmerknad(
  record: Record<string, unknown> | null | undefined,
): boolean {
  if (!record) return false;
  for (const key of ['bodyMarkdown', 'excerpt', 'title', 'content'] as const) {
    const value = record[key];
    if (typeof value === 'string' && textContainsRedaksjonsmerknad(value)) {
      return true;
    }
  }
  return false;
}