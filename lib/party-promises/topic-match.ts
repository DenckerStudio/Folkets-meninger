import { substantiveTitleSearchTerms } from '@/lib/search/topic-relevance-evidence';
import { officialPartyPromiseMatch, type OfficialRelatedEvidence, type RelatedSourceMatch } from '@/lib/sak/official-related-evidence';

export type PartyPromiseTopicMatchRow = {
  promise_text: string;
  source_url: string;
};

export function buildSakPartyPromiseSourceFilter(officialTitle: string): string | null {
  // Only substantive alphabetic stems from the official case title. A preliminary
  // text lookup is not qualification; the actual quote is checked below.
  const terms = substantiveTitleSearchTerms(officialTitle).filter(term => /^\p{L}{5,}$/u.test(term));
  return terms.length ? terms.map(term => `promise_text.ilike.%${term}%`).join(',') : null;
}

function validSourceUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      /\.[a-z]{2,}$/i.test(url.hostname) && !/\s/.test(raw);
  } catch {
    return false;
  }
}

export function filterPartyPromisesForSak<T extends PartyPromiseTopicMatchRow>(
  rows: readonly T[],
  context: OfficialRelatedEvidence,
): Array<T & { evidence: RelatedSourceMatch }> {
  return rows.flatMap(row => {
    if (!validSourceUrl(row.source_url) || !row.promise_text?.trim()) return [];
    // No AI tag, summary, chapter, program title, or party can establish topical relevance.
    const evidence = officialPartyPromiseMatch(context, row.promise_text);
    return evidence ? [{ ...row, evidence }] : [];
  });
}
