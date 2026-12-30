import type { SakssokSubSearch } from '@/lib/admin/research/sakssok/schema';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

const TYPO_FIXES: Array<[RegExp, string]> = [
  [/\bnoverende\b/gi, 'gjeldende'],
  [/\bnåværende\b/gi, 'gjeldende'],
];

export function normalizeSubSearchQuery(query: string): string {
  let out = query.trim();
  for (const [pattern, replacement] of TYPO_FIXES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, 200);
}

/** Sørg for at kjerneord fra problemstillingen finnes i hvert del-søk. */
export function anchorSubSearchQuery(problemStatement: string, subQuery: string): string {
  const problem = problemStatement.trim();
  let query = normalizeSubSearchQuery(subQuery);
  if (!problem) return query;
  const coreTerms = meaningfulQueryTerms(problem).filter((t) => t.length >= 4);
  if (coreTerms.length === 0) {
    const short = problem.slice(0, 48).trim();
    if (short && !query.toLowerCase().includes(short.toLowerCase().slice(0, 12))) {
      query = normalizeSubSearchQuery(`${short} ${query}`);
    }
    return query;
  }
  const missing = coreTerms.filter((t) => !query.toLowerCase().includes(t));
  if (missing.length === coreTerms.length) {
    return normalizeSubSearchQuery(`${coreTerms.slice(0, 2).join(' ')} ${query}`);
  }
  if (missing.length > 0) {
    return normalizeSubSearchQuery(`${missing.slice(0, 2).join(' ')} ${query}`);
  }
  return query;
}

export function normalizeSubSearchRows(
  rows: SakssokSubSearch[],
  problemStatement?: string,
): SakssokSubSearch[] {
  const problem = problemStatement?.trim() ?? '';
  return rows.map((row) => ({
    ...row,
    query: problem
      ? anchorSubSearchQuery(problem, row.query)
      : normalizeSubSearchQuery(row.query),
  }));
}