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

export const SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT = 4;

export type SomeDraftsStatusFilter = 'alle' | PublishingWorkflowStatus;

export type SomeDraftsPlatformFilter = 'alle' | PublishingSomeChannel;

export const SOME_DRAFTS_STATUS_FILTER_LABELS: Record<SomeDraftsStatusFilter, string> = {
  alle: 'Alle statuser',
  draft: 'Utkast',
  til_godkjenning: 'Venter godkjenning',
  godkjent: 'Godkjent',
  scheduled: 'Planlagt',
  avvist: 'Avvist',
};

export const SOME_DRAFTS_PLATFORM_FILTER_OPTIONS: SomeDraftsPlatformFilter[] = [
  'alle',
  ...PUBLISHING_SOME_CHANNELS,
];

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
  expanded: boolean,
  limit = SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT,
): { visible: SomeDraftRow[]; hiddenCount: number } {
  if (expanded || drafts.length <= limit) {
    return { visible: drafts, hiddenCount: 0 };
  }
  return { visible: drafts.slice(0, limit), hiddenCount: drafts.length - limit };
}