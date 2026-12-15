import {
  DEFAULT_MAX_CASE_AGE_DAYS,
  isCaseFinished,
  isCaseOlderThan,
  type CaseInfo,
} from '@/lib/notifications/filters';
import { routes } from '@/lib/routes';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import {
  issueMatchesInterests,
  matchedThemesForIssue,
} from '@/lib/profile/interest-feed/match';
import type {
  InterestFeedIssueRow,
  InterestFeedItem,
} from '@/lib/profile/interest-feed/types';

export const INTEREST_FEED_SECTION_LIMIT = 8;
export const INTEREST_FEED_LOOKBACK_DAYS = DEFAULT_MAX_CASE_AGE_DAYS;

export function issueToCaseInfo(issue: InterestFeedIssueRow): CaseInfo {
  const date = issue.lastUpdatedAt ?? issue.firstSeenAt ?? null;
  return {
    date,
    status: issue.status,
    ferdigbehandlet: issue.ferdigbehandlet,
  };
}

export function isEligibleInterestFeedCase(
  issue: InterestFeedIssueRow,
  now = Date.now(),
): boolean {
  const info = issueToCaseInfo(issue);
  if (isCaseFinished(info)) return false;
  if (isCaseOlderThan(info, INTEREST_FEED_LOOKBACK_DAYS, now)) return false;
  return true;
}

export function recencyTimestamp(issue: InterestFeedIssueRow): number {
  const candidates = [issue.firstSeenAt, issue.lastUpdatedAt].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  );
  if (candidates.length === 0) return 0;
  return Math.max(...candidates.map((iso) => Date.parse(iso)));
}

export type InterestFeedBuildInput = {
  issues: InterestFeedIssueRow[];
  categories: string[];
  labels: string[];
  activityAtByIssueId: Record<string, string>;
  debateTitleByIssueId: Record<string, string>;
};

function mapRowToItem(
  issue: InterestFeedIssueRow,
  categories: string[],
  labels: string[],
  debateTitleByIssueId: Record<string, string>,
  sortKey: string,
): InterestFeedItem {
  const debateTitle = debateTitleByIssueId[issue.id];
  return {
    issueId: issue.id,
    title: issue.title.trim() || `Sak ${issue.id}`,
    href: routes.sak(issue.id),
    matchedThemes: matchedThemesForIssue(issue, categories, labels),
    debateHeadline:
      typeof debateTitle === 'string' && debateTitle.trim().length > 0
        ? debateTitle.trim()
        : null,
    sortKey,
  };
}

export function selectInterestFeedIssues(input: InterestFeedBuildInput): {
  newItems: InterestFeedItem[];
  discussedItems: InterestFeedItem[];
} {
  const { issues, categories, labels, activityAtByIssueId, debateTitleByIssueId } = input;
  const pool = issues.filter(
    (issue) =>
      issueMatchesInterests(issue, categories, labels) && isEligibleInterestFeedCase(issue),
  );

  const newSorted = [...pool].sort((a, b) => recencyTimestamp(b) - recencyTimestamp(a));
  const newItems = newSorted.slice(0, INTEREST_FEED_SECTION_LIMIT).map((issue) =>
    mapRowToItem(
      issue,
      categories,
      labels,
      debateTitleByIssueId,
      new Date(recencyTimestamp(issue) || 0).toISOString(),
    ),
  );

  const discussedSorted = [...pool].sort((a, b) => {
    const aAct = Date.parse(activityAtByIssueId[a.id] ?? '') || 0;
    const bAct = Date.parse(activityAtByIssueId[b.id] ?? '') || 0;
    if (bAct !== aAct) return bAct - aAct;
    return recencyTimestamp(b) - recencyTimestamp(a);
  });

  const discussedWithActivity = discussedSorted.filter(
    (issue) => (Date.parse(activityAtByIssueId[issue.id] ?? '') || 0) > 0,
  );

  const discussedItems = discussedWithActivity.slice(0, INTEREST_FEED_SECTION_LIMIT).map((issue) =>
    mapRowToItem(
      issue,
      categories,
      labels,
      debateTitleByIssueId,
      activityAtByIssueId[issue.id] ?? '',
    ),
  );

  return { newItems, discussedItems };
}

export function hasInterestSelections(categories: string[], labels: string[]): boolean {
  return (
    categories.some((c) => c.trim().length > 0) || labels.some((l) => l.trim().length > 0)
  );
}

export function isDebateSourceLabel(label: string | null | undefined): boolean {
  return label === DEBATE_SUMMARY_SOURCE_LABEL;
}