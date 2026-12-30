import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';

const NUMBER_RE = /\b\d{1,4}(?:[.,]\d+)?%?\b/g;
const ISO_DATE_RE = /\b20\d{2}-\d{2}-\d{2}\b/g;
const NB_DATE_RE =
  /\b\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+20\d{2}\b/gi;
const LAW_ID_RE = /\b(?:nl|pl|for|lov)\s*-?\s*\d{4}-\d{2}-\d{2}-\d{3,6}\b/gi;
const PARTY_OR_NAME_RE =
  /\b(?:AP|H|FRP|SV|SP|V|MDG|R|KrF|Støre|Solberg|Gahr Støre)\b/g;

export type VerbatimCheckResult = { ok: true } | { ok: false; reason: string };

export function verifyVerbatimFactsInOutput(params: {
  sourceText: string;
  sourceUrl: string;
  outputs: string[];
}): VerbatimCheckResult {
  const combinedOut = params.outputs.join('\n');
  if (containsRelativeTimeWords(combinedOut)) {
    return { ok: false, reason: 'Utdata inneholder relative tidsord.' };
  }
  if (!combinedOut.includes(params.sourceUrl)) {
    return { ok: false, reason: 'Primærkilde-URL mangler i utdata.' };
  }

  const tokens = collectVerbatimTokens(combinedOut);
  const sourceNorm = normalizeForContains(params.sourceText);
  for (const token of tokens) {
    if (!sourceNorm.includes(normalizeForContains(token))) {
      return {
        ok: false,
        reason: `Fakta «${token}» finnes ikke ordrett i kildeteksten.`,
      };
    }
  }
  return { ok: true };
}

function collectVerbatimTokens(text: string): string[] {
  const set = new Set<string>();
  for (const re of [NUMBER_RE, ISO_DATE_RE, NB_DATE_RE, LAW_ID_RE, PARTY_OR_NAME_RE]) {
    for (const match of text.matchAll(re)) {
      const value = match[0].trim();
      if (value.length >= 2) set.add(value);
    }
  }
  return [...set];
}

function normalizeForContains(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ');
}