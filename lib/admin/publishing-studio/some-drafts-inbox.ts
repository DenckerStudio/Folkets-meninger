import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import {
  PUBLISHING_SOME_CHANNELS,
  SOME_CHANNEL_LABELS,
} from '@/lib/admin/publishing-studio/channels';
import {
  resolveWorkflowStatus,
  type PublishingWorkflowStatus,
} from '@/lib/admin/publishing-studio/draft-state';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

export const SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT = 2;

export const SOME_DRAFTS_INBOX_GROUP_EXPAND_BATCH = 2;

export type SomeDraftsStatusFilter = 'alle' | PublishingWorkflowStatus;

export type SomeDraftsPlatformFilter = 'alle' | PublishingSomeChannel;

export const SOME_DRAFTS_STATUS_FILTER_LABELS: Record<SomeDraftsStatusFilter, string> = {
  alle: 'Alle statuser',
  draft: 'Utkast',
  til_godkjenning: 'Venter godkjenning',
  godkjent: 'Godkjent',
  scheduled: 'Planlagt',
  avvist: 'Avvist',
  arkivert: 'Arkivert fra kø',
};

export const SOME_DRAFTS_PLATFORM_FILTER_OPTIONS: SomeDraftsPlatformFilter[] = [
  'alle',
  ...PUBLISHING_SOME_CHANNELS,
];

export function someDraftInboxStatusLabel(status: PublishingWorkflowStatus): string {
  return SOME_DRAFTS_STATUS_FILTER_LABELS[status];
}

export function someDraftDisplayStatus(draft: SomeDraftRow): PublishingWorkflowStatus {
  return resolveWorkflowStatus({
    workflowStatus: draft.workflowStatus,
    scheduledAt: draft.scheduledAt,
  });
}

export function firstLineOfSomeDraftBody(draft: SomeDraftRow): string {
  const fromThread = [...draft.threadParts]
    .sort((a, b) => a.partIndex - b.partIndex)[0]
    ?.bodyText?.trim();
  const text = (fromThread || draft.bodyText || '').trim();
  const line = text.split(/\r?\n/)[0]?.trim() ?? '';
  return line || 'Tomt utkast';
}

export function someDraftSourceLabel(draft: SomeDraftRow): string {
  if (draft.relatedTitle?.trim()) return draft.relatedTitle.trim();
  if (draft.relatedKind === 'blog') return 'Blogginnlegg';
  if (draft.relatedKind === 'sak') return 'Sak';
  if (draft.relatedKind === 'ord_vs_handling') return 'Ord vs. handling';
  if (draft.relatedKind === 'debatten') return 'Debatten';
  if (draft.relatedKind === 'search') return 'Søk';
  return 'Uten kilde';
}

export function fullTextOfSomeDraft(draft: SomeDraftRow): string {
  return (
    [...draft.threadParts]
      .sort((a, b) => a.partIndex - b.partIndex)
      .map((p) => p.bodyText.trim())
      .filter(Boolean)
      .join('\n\n') ||
    draft.bodyText.trim() ||
    'Tomt utkast'
  );
}

export function filterSomeDraftsForInbox(
  drafts: SomeDraftRow[],
  query: string,
  platform: SomeDraftsPlatformFilter,
  status: SomeDraftsStatusFilter,
): SomeDraftRow[] {
  const q = query.trim().toLowerCase();
  return drafts.filter((draft) => {
    if (platform !== 'alle' && draft.channel !== platform) return false;
    if (status !== 'alle' && someDraftDisplayStatus(draft) !== status) return false;
    if (!q) return true;
    const haystack = [
      draft.bodyText,
      draft.relatedTitle,
      draft.linkUrl,
      draft.relatedId,
      SOME_CHANNEL_LABELS[draft.channel],
      draft.hashtags.join(' '),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function countSomeDraftsByChannel(
  drafts: SomeDraftRow[],
  query: string,
  status: SomeDraftsStatusFilter,
): Partial<Record<PublishingSomeChannel, number>> {
  const counts: Partial<Record<PublishingSomeChannel, number>> = {};
  for (const draft of drafts) {
    if (status !== 'alle' && someDraftDisplayStatus(draft) !== status) continue;
    if (query.trim()) {
      const haystack = [
        draft.bodyText,
        draft.relatedTitle,
        draft.linkUrl,
        draft.relatedId,
        SOME_CHANNEL_LABELS[draft.channel],
        draft.hashtags.join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query.trim().toLowerCase())) continue;
    }
    counts[draft.channel] = (counts[draft.channel] ?? 0) + 1;
  }
  return counts;
}

export function platformChipOrderFromDrafts(drafts: SomeDraftRow[]): PublishingSomeChannel[] {
  const present = new Set(drafts.map((d) => d.channel));
  return PUBLISHING_SOME_CHANNELS.filter((ch) => present.has(ch));
}

export type SomeDraftsChannelGroup = {
  channel: PublishingSomeChannel;
  label: string;
  drafts: SomeDraftRow[];
};

export function groupSomeDraftsByChannel(drafts: SomeDraftRow[]): SomeDraftsChannelGroup[] {
  const buckets = new Map<PublishingSomeChannel, SomeDraftRow[]>();
  for (const draft of drafts) {
    const list = buckets.get(draft.channel) ?? [];
    list.push(draft);
    buckets.set(draft.channel, list);
  }
  return PUBLISHING_SOME_CHANNELS.filter((ch) => buckets.has(ch)).map((channel) => ({
    channel,
    label: SOME_CHANNEL_LABELS[channel],
    drafts: (buckets.get(channel) ?? []).sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    ),
  }));
}

export function visibleDraftsInGroup(
  drafts: SomeDraftRow[],
  visibleCount: number,
  defaultLimit = SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT,
): { visible: SomeDraftRow[]; hiddenCount: number; canShowFewer: boolean } {
  const limit = Math.max(defaultLimit, visibleCount);
  if (drafts.length <= limit) {
    return {
      visible: drafts,
      hiddenCount: 0,
      canShowFewer: limit > defaultLimit,
    };
  }
  return {
    visible: drafts.slice(0, limit),
    hiddenCount: drafts.length - limit,
    canShowFewer: limit > defaultLimit,
  };
}

export function countRenderedSomeDraftCards(input: {
  filteredDrafts: SomeDraftRow[];
  platformFilter: SomeDraftsPlatformFilter;
  groups: SomeDraftsChannelGroup[];
  perChannelVisible: Partial<Record<PublishingSomeChannel, number>>;
  collapsedChannels: ReadonlySet<PublishingSomeChannel>;
}): number {
  const { filteredDrafts, platformFilter, groups, perChannelVisible, collapsedChannels } = input;
  if (platformFilter !== 'alle') {
    return filteredDrafts.length;
  }
  let total = 0;
  for (const group of groups) {
    if (collapsedChannels.has(group.channel)) continue;
    const shown =
      perChannelVisible[group.channel] ?? SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT;
    total += Math.min(group.drafts.length, Math.max(SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT, shown));
  }
  return total;
}