import { getSporsmalEmner } from '@/lib/stortinget-sporsmal';
import type { StortingetSporsmal } from '@/lib/stortinget-sporsmal';
import { parseSimilarSakFacets } from '@/lib/sak/similar-issues-labels';

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export function normalizeSporsmalEmne(value: string): string {
  return value.trim().toLocaleLowerCase('nb');
}

export function emnerFromSporsmalItem(item: Pick<StortingetSporsmal, 'emne_liste'>): string[] {
  return getSporsmalEmner(item as StortingetSporsmal);
}

export function emnerFromIssueRow(row: {
  emner?: unknown;
  komite_navn?: unknown;
  komite_raw?: unknown;
}): string[] {
  return parseSimilarSakFacets(row).emner;
}

export function sharedEmnerCount(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const normalizedB = new Set(b.map(normalizeSporsmalEmne));
  let count = 0;
  for (const emne of a) {
    if (normalizedB.has(normalizeSporsmalEmne(emne))) count += 1;
  }
  return count;
}

export function emnerFromSporsmalDbJson(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const names: string[] = [];
  for (const entry of raw) {
    const name =
      cleanText(typeof entry === 'string' ? entry : (entry as { navn?: unknown } | null)?.navn);
    if (!name) continue;
    const key = normalizeSporsmalEmne(name);
    if (!names.some((existing) => normalizeSporsmalEmne(existing) === key)) {
      names.push(name);
    }
  }
  return names;
}