import type { ChangelogEntry } from '@/lib/appens-fremtid/constants';

export const UNPUBLISHED_CHANGELOG_STATUSES = ['draft', 'postponed'] as const;
export type UnpublishedChangelogStatus = (typeof UNPUBLISHED_CHANGELOG_STATUSES)[number];

export function isUnpublishedChangelogStatus(
  status: ChangelogEntry['publicationStatus'],
): status is UnpublishedChangelogStatus {
  return status === 'draft' || status === 'postponed';
}

export function isUnpublishedChangelogEntry(entry: ChangelogEntry): boolean {
  return isUnpublishedChangelogStatus(entry.publicationStatus);
}

export function changelogPrNumbers(entry: ChangelogEntry): number[] {
  const fromArray = entry.sourcePrNumbers ?? [];
  if (entry.sourcePr != null && !fromArray.includes(entry.sourcePr)) {
    return [...fromArray, entry.sourcePr].sort((a, b) => a - b);
  }
  return fromArray.slice().sort((a, b) => a - b);
}

/** Foreslå tittel og sammenslått brødtekst fra valgte upubliserte oppføringer (nyeste PR først). */
export function buildMergedChangelogDraft(entries: ChangelogEntry[]): { title: string; body: string } {
  const sorted = entries
    .slice()
  .sort((a, b) => {
      const aWhen = a.sourcePrMergedAt ?? a.createdAt;
      const bWhen = b.sourcePrMergedAt ?? b.createdAt;
      return bWhen.localeCompare(aWhen);
    });

  const title = sorted[0]?.title?.trim() ?? 'Sammenslått endring';
  const parts = sorted
    .map((entry) => entry.body.trim())
    .filter(Boolean);
  const body = parts.join('\n\n');
  return { title, body };
}

export function changelogStatusLabel(status: ChangelogEntry['publicationStatus']): string {
  switch (status) {
    case 'draft':
      return 'Utkast';
    case 'published':
      return 'Publisert';
    case 'postponed':
      return 'Utsatt';
    case 'discarded':
      return 'Forkastet';
    case 'merged':
      return 'Slått sammen';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}