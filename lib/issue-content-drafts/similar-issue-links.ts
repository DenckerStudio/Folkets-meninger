import { routes } from '@/lib/routes';
import { getStortingetSakUrl } from '@/lib/stortinget-horinger';
import {
  exactOfficialCaseTitle, officialRelatedCaseMatch, type OfficialRelatedEvidence, type RelatedSourceMatch,
} from '@/lib/sak/official-related-evidence';

export type PublishedSimilarIssueLink = {
  id: string;
  href: string;
  officialUrl: string;
  title: string;
  evidence: RelatedSourceMatch;
};

export function normalizedSimilarIssueIds(currentIssueId: string, ids: readonly string[]): string[] {
  return [...new Set(ids.map(id => id.trim()).filter(id => /^[1-9]\d{0,11}$/.test(id) && id !== currentIssueId))].slice(0, 5);
}

export function buildPublishedSimilarIssueLinks(
  context: OfficialRelatedEvidence,
  requested: readonly string[],
  rows: readonly { id?: unknown; official_id?: unknown; official_title?: unknown }[],
): PublishedSimilarIssueLink[] {
  if (!/^[1-9]\d{0,11}$/.test(context.issueId) || !context.officialTitle.trim()) return [];
  return normalizedSimilarIssueIds(context.issueId, requested).flatMap(id => {
    const matches = rows.filter(row => row.id === id);
    if (matches.length !== 1) return [];
    const official = exactOfficialCaseTitle(id, matches[0].official_id, matches[0].official_title);
    if (!official) return [];
    const evidence = officialRelatedCaseMatch(context, official);
    if (!evidence) return [];
    return [{ id, href: routes.sak(id), officialUrl: getStortingetSakUrl(id), title: official, evidence }];
  });
}
