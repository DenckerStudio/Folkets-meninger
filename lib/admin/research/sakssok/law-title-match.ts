/**
 * Fuzzy matching of AI-suggested law titles against Lovdata document titles.
 */

import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';

function parentheticalAliases(raw: string): string[] {
  const out: string[] = [];
  for (const match of raw.matchAll(/\(([^)]+)\)/gi)) {
    const inner = match[1]?.trim().toLowerCase();
    if (inner && inner.length >= 4) out.push(inner);
  }
  return out;
}

export function normalizeLawTitleForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zæøå0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleTokens(raw: string): string[] {
  return normalizeLawTitleForMatch(raw)
    .split(/\s+/)
    .filter((t) => t.length >= 4);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dist[i][0] = i;
  for (let j = 0; j < cols; j += 1) dist[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost);
    }
  }
  return dist[a.length][b.length];
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen < 4) return 0;
  const dist = levenshtein(a, b);
  return 1 - dist / maxLen;
}

/** 0–1 score: hint title vs document title (tolerates misspellings and invented short titles). */
export function fuzzyLawTitleMatchScore(hintTitle: string, documentTitle: string): number {
  const hintNorm = normalizeLawTitleForMatch(hintTitle);
  const docNorm = normalizeLawTitleForMatch(documentTitle);
  if (!hintNorm || !docNorm) return 0;
  if (docNorm.includes(hintNorm) || hintNorm.includes(docNorm)) return 1;

  const hintCompact = hintNorm.replace(/\s+/g, '');
  const docCompact = docNorm.replace(/\s+/g, '');
  if (docCompact.includes(hintCompact) || hintCompact.includes(docCompact)) return 0.95;

  for (const alias of parentheticalAliases(documentTitle)) {
    const aliasNorm = normalizeLawTitleForMatch(alias);
    if (aliasNorm.includes(hintNorm) || hintNorm.includes(aliasNorm)) return 1;
    const aliasScore = fuzzyLawTitleMatchScore(hintTitle, alias);
    if (aliasScore >= 0.85) return aliasScore;
  }

  const ht = titleTokens(hintTitle);
  const dt = titleTokens(documentTitle);
  if (ht.length === 0) return 0;

  let matched = 0;
  for (const hTok of ht) {
    let best = 0;
    for (const dTok of dt) {
      best = Math.max(best, tokenSimilarity(hTok, dTok));
    }
    if (best >= 0.78) matched += best;
  }
  return Math.min(1, matched / ht.length);
}

export function haystackMatchesLegalHintPhrase(haystack: string, phrase: string): boolean {
  const parts = phrase
    .toLowerCase()
    .split(/\s+/)
    .filter((p) => p.length >= 4);
  if (parts.length === 0) return false;
  if (parts.length === 1) {
    return haystackContainsVariant(haystack, parts[0] ?? '');
  }
  const lower = haystack.toLowerCase();
  return parts.every((p) => lower.includes(p));
}