import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';
import {
  deterministicRelatedTerms,
  expandedSearchTerms,
} from '@/lib/admin/research/sakssok/norwegian-query';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const LAW_STOP = new Set([
  'norge',
  'norsk',
  'norske',
  'regjeringen',
  'departement',
  'problem',
  'sak',
  'saker',
]);

const LAW_HINTS = new Set([
  'bil',
  'kjøretøy',
  'vegtrafikk',
  'trafikk',
  'transport',
  'typegodkjenning',
  'godkjenning',
  'forskrift',
  'lov',
  'sikkerhet',
  'selvkjørende',
  'automatisk',
  'fører',
  'kamera',
  'datasenter',
  'strøm',
  'energi',
  'medium',
  'medier',
  'aldersgrense',
  'barn',
  'personvern',
  'marked',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !LAW_STOP.has(t));
}

/** Terms suited for Lovdata / Meilisearch (subject + news context, not raw question words only). */
export function deriveLegalSearchQuery(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): string {
  const freq = new Map<string, number>();
  const bump = (word: string, weight = 1) => {
    if (word.length < 3 || LAW_STOP.has(word)) return;
    freq.set(word, (freq.get(word) ?? 0) + weight);
  };

  for (const term of meaningfulQueryTerms(problemStatement)) bump(term, 1);
  for (const related of deterministicRelatedTerms(meaningfulQueryTerms(problemStatement))) {
    bump(related, 2);
  }

  for (const hit of newsHits.slice(0, 12)) {
    const hay = `${hit.title} ${hit.snippet} ${hit.bodyText ?? ''}`;
    for (const word of tokenize(hay)) {
      const boost = LAW_HINTS.has(word) ? 3 : 1;
      bump(word, boost);
    }
  }

  const ranked = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
  const picked: string[] = [];
  for (const [word] of ranked) {
    if (picked.length >= 8) break;
    if (LAW_HINTS.has(word) || picked.length < 4) picked.push(word);
  }

  if (picked.length === 0) {
    return meaningfulQueryTerms(problemStatement).slice(0, 5).join(' ');
  }
  return picked.join(' ');
}

export function rankLovdataByRelevance<T extends { title: string; excerpt: string; paragraph: string }>(
  rows: T[],
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): T[] {
  const legalQuery = deriveLegalSearchQuery(problemStatement, newsHits);
  const terms = expandedSearchTerms(legalQuery);
  const scored = rows.map((row) => {
    const hay = `${row.title} ${row.paragraph} ${row.excerpt}`;
    const matched = terms.length
      ? terms.reduce((acc, t) => (hay.toLowerCase().includes(t) ? acc + 1 : acc), 0)
      : 0;
    const density = matched / Math.max(terms.length, 1);
    return { row, score: density * 10 + matched };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.row);
}

export function englishEurLexFallbackQuery(
  problemStatement: string,
  newsHits: SakssokSourceHit[],
): string {
  const legal = deriveLegalSearchQuery(problemStatement, newsHits);
  const tokens = tokenize(`${legal} ${problemStatement}`);
  const map: Record<string, string> = {
    bil: 'vehicle',
    kjøretøy: 'vehicle',
    vegtrafikk: 'road traffic',
    selvkjørende: 'automated driving',
    automatisk: 'automated',
    godkjenning: 'approval',
    typegodkjenning: 'type approval',
    sikkerhet: 'safety',
    datasenter: 'data centre',
    datasentre: 'data centres',
    strøm: 'electricity',
    energi: 'energy',
    medium: 'media',
    medier: 'media',
    aldersgrense: 'age limit',
    barn: 'children',
    sosiale: 'social',
  };
  const en: string[] = [];
  for (const t of tokens) {
    if (map[t]) en.push(map[t]);
  }
  if (en.length === 0) {
    return 'automated driving safety approval';
  }
  return [...new Set(en)].slice(0, 6).join(' ');
}