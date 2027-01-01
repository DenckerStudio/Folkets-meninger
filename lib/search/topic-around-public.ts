import { topicExcerptEvidence } from '@/lib/search/topic-relevance-evidence';
import {
  shouldShowPublicTopicAroundSection,
  TOPIC_AROUND_PUBLIC_MIN_ITEMS,
} from '@/lib/search/topic-around-filters';
import type {
  TopicAroundSearchItem,
  TopicAroundSearchResult,
} from '@/lib/search/topic-around-search';

export function dedupeTopicAroundHitsByIssueIds(
  items: readonly TopicAroundSearchItem[],
  excludeIssueIds: readonly string[],
): TopicAroundSearchItem[] {
  const exclude = new Set(excludeIssueIds.map((id) => id.trim()).filter(Boolean));
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = item.issueId.trim();
    if (!id || exclude.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * A sitting-wide Storting transcript may be indexed against several unrelated
 * issues. The same excerpt is not independent evidence for each issue title,
 * and choosing the first match would still assert an unverified relation.
 * Suppress all ambiguous cross-issue copies, even with different source URLs.
 */
function excerptKey(excerpt: string | null): string {
  return (excerpt ?? '').normalize('NFKC').toLocaleLowerCase('nb-NO')
    .replace(/^[\s.…]+|[\s.…]+$/gu, '')
    .replace(/\s+/gu, ' ').trim();
}

export function suppressAmbiguousTopicExcerpts(
  items: readonly TopicAroundSearchItem[],
): TopicAroundSearchItem[] {
  const issueIdsByExcerpt = new Map<string, Set<string>>();
  for (const item of items) {
    const excerpt = excerptKey(item.excerpt);
    const id = item.issueId.trim();
    if (!excerpt || !id) continue;
    const ids = issueIdsByExcerpt.get(excerpt) ?? new Set<string>();
    ids.add(id);
    issueIdsByExcerpt.set(excerpt, ids);
  }

  return items.filter((item) => {
    const excerpt = excerptKey(item.excerpt);
    return Boolean(excerpt) && (issueIdsByExcerpt.get(excerpt)?.size ?? 0) === 1;
  });
}

export function logTopicAroundPublicSkipped(
  issueId: string,
  reason: string,
  detail?: Record<string, unknown>,
): void {
  console.warn('[topic-around] public sak: skjuler seksjon', {
    issueId,
    reason,
    ...detail,
  });
}

/**
 * Offentlig saksside: ingen feil-UI — returner null ved feil, for få treff eller tom liste
 * (samme som under k-terskel). Admin bruker rå `fetchTopicAroundSearch`-resultat.
 */
export function resolvePublicTopicAroundSakSection(input: {
  result: TopicAroundSearchResult;
  issueId: string;
  excludeIssueIds?: readonly string[];
}): TopicAroundSearchItem[] | null {
  const issueId = input.issueId.trim();
  if (!issueId) return null;

  if (!input.result.ok) {
    if (input.result.reason !== 'disabled') {
      logTopicAroundPublicSkipped(issueId, input.result.reason);
    }
    return null;
  }

  const exclude = new Set<string>([issueId]);
  for (const raw of input.excludeIssueIds ?? []) {
    const id = raw.trim();
    if (id) exclude.add(id);
  }

  const distinctExcerpts = suppressAmbiguousTopicExcerpts(input.result.items);
  const themeLabel = input.result.themeLabel;
  const supported = distinctExcerpts.flatMap((item) => {
    const evidence = topicExcerptEvidence({ title: themeLabel, candidateTitle: item.issueTitle, excerpt: item.excerpt });
    return evidence.length ? [{ ...item, relatedReason: `Felles nøkkelord: ${evidence.join(', ')}` }] : [];
  });
  const deduped = dedupeTopicAroundHitsByIssueIds(supported, [...exclude]);
  if (!shouldShowPublicTopicAroundSection(deduped.length)) {
    if (deduped.length > 0) {
      logTopicAroundPublicSkipped(issueId, 'below_public_threshold', {
        count: deduped.length,
        min: TOPIC_AROUND_PUBLIC_MIN_ITEMS,
      });
    }
    return null;
  }

  return deduped;
}

export { TOPIC_AROUND_PUBLIC_MIN_ITEMS };