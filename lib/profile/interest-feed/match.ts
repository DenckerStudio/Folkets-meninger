import type { InterestFeedIssueRow } from '@/lib/profile/interest-feed/types';

export function normalizeInterestToken(value: string): string {
  return value.trim();
}

export function issueMatchesInterests(
  issue: Pick<InterestFeedIssueRow, 'category' | 'aiLabels'>,
  categories: string[],
  labels: string[],
): boolean {
  const categorySet = new Set(categories.map(normalizeInterestToken).filter(Boolean));
  const labelSet = new Set(labels.map(normalizeInterestToken).filter(Boolean));

  const category = issue.category ? normalizeInterestToken(issue.category) : '';
  if (category && categorySet.has(category)) {
    return true;
  }

  for (const raw of issue.aiLabels) {
    const label = normalizeInterestToken(raw);
    if (label && labelSet.has(label)) {
      return true;
    }
  }

  return false;
}

/** Themes from the user's selection that this issue hits (for list metadata). */
export function matchedThemesForIssue(
  issue: Pick<InterestFeedIssueRow, 'category' | 'aiLabels'>,
  categories: string[],
  labels: string[],
): string[] {
  const hits = new Set<string>();
  const categorySet = new Set(categories.map(normalizeInterestToken).filter(Boolean));
  const labelSet = new Set(labels.map(normalizeInterestToken).filter(Boolean));

  const category = issue.category ? normalizeInterestToken(issue.category) : '';
  if (category && categorySet.has(category)) {
    hits.add(category);
  }

  for (const raw of issue.aiLabels) {
    const label = normalizeInterestToken(raw);
    if (label && labelSet.has(label)) {
      hits.add(label);
    }
  }

  return [...hits].sort((a, b) => a.localeCompare(b, 'nb'));
}