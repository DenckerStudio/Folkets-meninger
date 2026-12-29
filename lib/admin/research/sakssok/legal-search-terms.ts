import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { meaningfulQueryTerms, passesRelevanceThreshold } from '@/lib/admin/research/sakssok/query-terms';
import { GENERIC_SEARCH_TERMS } from '@/lib/admin/research/sakssok/relevance-scoring';
import {
  deterministicRelatedTerms,
  expandNorwegianToken,
} from '@/lib/admin/research/sakssok/norwegian-query';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const LAW_STOP = new Set([
  ...GENERIC_SEARCH_TERMS,
  'for',
  'til',
  'med',
  'og',
  'på',
  'av',
  'om',
  'fra',
  'ved',
  'den',
  'det',
  'de',
  'som',
  'kan',
  'skal',
  'har',
  'alle',
  'nye',
  'etter',
  'uten',
  'problem',
  'sak',
  'saker',
  'norge',
  'norsk',
  'norske',
]);

function legalTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !LAW_STOP.has(t));
}

function rankedLegalTokens(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): string[] {
  const freq = new Map<string, number>();
  const bump = (word: string, weight: number) => {
    if (word.length < 3 || LAW_STOP.has(word)) return;
    freq.set(word, (freq.get(word) ?? 0) + weight);
  };
  const problemTokens = meaningfulQueryTerms(problemStatement);
  for (const term of problemTokens) bump(term, 4);
  for (const term of problemTokens) {
    const related = deterministicRelatedTerms([term, ...expandNorwegianToken(term)]);
    for (const word of related) bump(word, 3);
  }
  for (const term of deterministicQueryExpansion(problemStatement)) {
    if (term.length < 5 || GENERIC_SEARCH_TERMS.has(term) || LAW_STOP.has(term)) continue;
    bump(term, 2);
  }
  for (const hit of newsHits.slice(0, 10)) {
    const hay = `${hit.title} ${hit.snippet} ${hit.bodyText ?? ''}`;
    if (!passesRelevanceThreshold(hay, problemStatement)) continue;
    for (const word of legalTokens(hay)) bump(word, 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w);
}

/** Several short Meilisearch queries (2–3 words) instead of one long string. */
export function deriveLegalSearchQueries(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): string[] {
  const ranked = rankedLegalTokens(problemStatement, newsHits);
  const pool = ranked.filter(
    (t) => t.length >= 4 && !GENERIC_SEARCH_TERMS.has(t) && !LAW_STOP.has(t),
  );
  if (pool.length === 0) {
    return meaningfulQueryTerms(problemStatement)
      .filter((t) => !LAW_STOP.has(t))
      .slice(0, 2);
  }

  const queries: string[] = [];
  if (pool.includes('typegodkjenning')) queries.push('godkjenning bil tilhenger');
  if (pool.includes('selvkjørende')) {
    queries.push('selvkjørende typegodkjenning', 'selvkjørende kjøretøy');
  }
  for (let i = 0; i < pool.length && queries.length < 6; i += 1) {
    const a = pool[i];
    const b = pool[i + 1];
    if (a && b) queries.push(`${a} ${b}`);
    else if (a) queries.push(a);
  }
  if (pool[0] && pool[2]) queries.push(`${pool[0]} ${pool[2]}`);
  return [...new Set(queries)].slice(0, 8);
}

export function rankLovdataByRelevance<T extends { title: string; excerpt: string; paragraph: string }>(
  rows: T[],
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): T[] {
  const tokens = rankedLegalTokens(problemStatement, newsHits);
  const weighted = tokens.map((t, index) => ({ t, w: Math.max(1, 6 - index) }));
  const scored = rows.map((row) => {
    const hay = `${row.title} ${row.paragraph} ${row.excerpt}`.toLowerCase();
    let score = 0;
    for (const { t, w } of weighted) {
      const variants = expandNorwegianToken(t);
      if (variants.some((v) => hay.includes(v))) score += w;
    }
    if (hay.includes('bilforskriften') || hay.includes('godkjenning av bil')) score += 4;
    return { row, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.row);
}

const EN_MAP: Record<string, string> = {
  selvkjørende: 'automated',
  fsd: 'automated',
  bil: 'vehicle',
  kjøretøy: 'vehicle',
  typegodkjenning: 'type-approval',
  vegtrafikk: 'traffic',
  datasenter: 'datacenter',
  datasentre: 'datacenter',
  strøm: 'electricity',
  energi: 'energy',
  aldersgrense: 'age',
  sosiale: 'social',
  medium: 'media',
  medier: 'media',
  barn: 'children',
};

export type EurLexFallbackPlan = { query: string } | { skip: true; reason: string };

export function englishEurLexFallbackPlan(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): EurLexFallbackPlan {
  const ranked = rankedLegalTokens(problemStatement, newsHits);
  const en: string[] = [];
  for (const token of ranked) {
    if (GENERIC_SEARCH_TERMS.has(token)) continue;
    const mapped = EN_MAP[token];
    if (mapped) en.push(mapped);
    if (en.length >= 2) break;
  }
  const unique = [...new Set(en)];
  if (unique.length === 0) {
    return { skip: true, reason: 'Ingen distinkte engelske søkeord for EUR-Lex-fallback' };
  }
  return { query: unique.join(' ') };
}

/** @deprecated Bruk englishEurLexFallbackPlan */
export function englishEurLexFallbackQuery(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): string {
  const plan = englishEurLexFallbackPlan(problemStatement, newsHits);
  return 'skip' in plan ? '' : plan.query;
}