import type { SakssokSubSearch } from '@/lib/admin/research/sakssok/schema';

const TYPO_FIXES: Array<[RegExp, string]> = [
  [/\bnoverende\b/gi, 'gjeldende'],
  [/\bnåværende\b/gi, 'gjeldende'],
  [/\btransportstyret\b/gi, 'Statens vegvesen'],
  [/\btransport styr\b/gi, 'Statens vegvesen'],
];

export function normalizeSubSearchQuery(query: string): string {
  let out = query.trim();
  for (const [pattern, replacement] of TYPO_FIXES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, 200);
}

export function normalizeSubSearchRows(rows: SakssokSubSearch[]): SakssokSubSearch[] {
  return rows.map((row) => ({
    ...row,
    query: normalizeSubSearchQuery(row.query),
  }));
}