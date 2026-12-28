import { adminBlogPostUrl } from '@/lib/blog/urls';
import { EDITORIAL_BLOG_PUBLISHED_LOOKBACK_DAYS } from '@/lib/admin/redaksjonell-kalender/constants';
import {
  listmonkCampaignAdminUrl,
  postizPostAdminUrl,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import type {
  EditorialCalendarChannel,
  EditorialCalendarItem,
  EditorialCalendarStatus,
  EditorialChannelMeta,
} from '@/lib/admin/redaksjonell-kalender/types';
import {
  publiseringsstudioNewsletterDraftHref,
  publiseringsstudioSomeDraftHref,
} from '@/lib/admin/publishing-studio/navigation';
import type { NewsletterDraftRow, SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import type { PayloadPost } from '@/lib/cms/types';

const MS_PER_DAY = 86_400_000;

function parseIsoMs(value: string | null | undefined): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function pickCalendarAt(...candidates: Array<string | null | undefined>): string {
  for (const candidate of candidates) {
    const ms = parseIsoMs(candidate);
    if (ms !== null) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export function mapBlogPostToCalendarItems(post: PayloadPost, now: Date): EditorialCalendarItem[] {
  const id = String(post.id);
  const title = post.title?.trim() || 'Uten tittel';
  const reviewHref = adminBlogPostUrl(id);
  if (!reviewHref) return [];

  const publishedMs = parseIsoMs(post.publishedAt);
  const nowMs = now.getTime();
  const lookbackFrom = nowMs - EDITORIAL_BLOG_PUBLISHED_LOOKBACK_DAYS * MS_PER_DAY;

  if (post._status === 'draft') {
    const scheduledFuture = publishedMs !== null && publishedMs > nowMs;
    return [
      {
        id: `blogg:${id}`,
        channel: 'blogg',
        status: scheduledFuture ? 'planlagt' : 'utkast',
        title,
        calendarAt: pickCalendarAt(
          scheduledFuture ? post.publishedAt : null,
          post.updatedAt,
          post.createdAt,
        ),
        reviewHref,
        reviewHrefExternal: true,
        subtitle: scheduledFuture ? 'Planlagt i CMS' : 'Utkast i CMS',
      },
    ];
  }

  if (post._status !== 'published') return [];

  if (publishedMs === null) {
    return [
      {
        id: `blogg:${id}`,
        channel: 'blogg',
        status: 'publisert',
        title,
        calendarAt: pickCalendarAt(post.updatedAt, post.createdAt),
        reviewHref,
        reviewHrefExternal: true,
        subtitle: 'Publisert',
      },
    ];
  }

  if (publishedMs > nowMs) {
    return [
      {
        id: `blogg:${id}`,
        channel: 'blogg',
        status: 'planlagt',
        title,
        calendarAt: new Date(publishedMs).toISOString(),
        reviewHref,
        reviewHrefExternal: true,
        subtitle: 'Planlagt publisering',
      },
    ];
  }

  if (publishedMs < lookbackFrom) return [];

  return [
    {
      id: `blogg:${id}`,
      channel: 'blogg',
      status: 'publisert',
      title,
      calendarAt: new Date(publishedMs).toISOString(),
      reviewHref,
      reviewHrefExternal: true,
      subtitle: 'Publisert',
    },
  ];
}

export type ListmonkCampaignRow = {
  id: number;
  name?: string | null;
  subject?: string | null;
  status?: string | null;
  send_at?: string | null;
  started_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

export function mapListmonkCampaignToCalendarItem(
  row: ListmonkCampaignRow,
  now: Date,
): EditorialCalendarItem | null {
  const id = row.id;
  const title = (row.subject?.trim() || row.name?.trim() || `Kampanje ${id}`).slice(0, 240);
  const reviewHref = listmonkCampaignAdminUrl(id);
  if (!reviewHref) return null;

  const statusRaw = (row.status ?? '').toLowerCase();
  const sendMs = parseIsoMs(row.send_at);
  const startedMs = parseIsoMs(row.started_at);
  const nowMs = now.getTime();

  let status: EditorialCalendarStatus;
  switch (statusRaw) {
    case 'draft':
      status = 'utkast';
      break;
    case 'scheduled':
      status = 'planlagt';
      break;
    case 'running':
    case 'finished':
    case 'sent':
      status = 'publisert';
      break;
    case 'paused':
      status = sendMs !== null && sendMs > nowMs ? 'planlagt' : 'utkast';
      break;
    case 'cancelled':
      return null;
    default:
      status = sendMs !== null && sendMs > nowMs ? 'planlagt' : 'utkast';
  }

  const calendarAt = pickCalendarAt(
    status === 'planlagt' ? row.send_at : null,
    status === 'publisert' ? row.started_at ?? row.send_at : null,
    row.send_at,
    row.updated_at,
    row.created_at,
  );

  return {
    id: `nyhetsbrev:${id}`,
    channel: 'nyhetsbrev',
    status,
    title,
    calendarAt,
    reviewHref,
    reviewHrefExternal: true,
    rescheduleDisabled: true,
    subtitle: row.name?.trim() || null,
  };
}

export type PostizPostRow = {
  id: string;
  content?: string | null;
  publishDate?: string | null;
  state?: string | null;
  integration?: { name?: string | null } | null;
};

function trimPostizContent(content: string | null | undefined): string {
  const text = (content ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Uten tekst';
  return text.length > 120 ? `${text.slice(0, 117)}…` : text;
}

function isLocalDraftSchedulable(workflowStatus: SomeDraftRow['workflowStatus']): boolean {
  return workflowStatus !== 'avvist';
}

export function mapLocalSomeDraftUnscheduledItem(draft: SomeDraftRow): EditorialCalendarItem | null {
  if (draft.scheduledAt?.trim()) return null;
  if (!isLocalDraftSchedulable(draft.workflowStatus)) return null;
  const title = draft.relatedTitle?.trim() || draft.bodyText.trim().slice(0, 120) || 'SoMe-utkast';
  const updatedMs = parseIsoMs(draft.updatedAt) ?? Date.now();
  return {
    id: `some:local:${draft.id}`,
    channel: 'some',
    status: 'utkast',
    title,
    calendarAt: new Date(updatedMs).toISOString(),
    reviewHref: publiseringsstudioSomeDraftHref(draft.id),
    reviewHrefExternal: false,
    schedulePending: true,
    subtitle: 'Uplanlagt lokalt SoMe-utkast',
  };
}

export function mapLocalNewsletterDraftUnscheduledItem(
  draft: NewsletterDraftRow,
): EditorialCalendarItem | null {
  if (draft.scheduledAt?.trim()) return null;
  if (draft.workflowStatus === 'avvist') return null;
  const title = draft.subject.trim() || 'Nyhetsbrev-utkast';
  const updatedMs = parseIsoMs(draft.updatedAt) ?? Date.now();
  return {
    id: `nyhetsbrev:local:${draft.id}`,
    channel: 'nyhetsbrev',
    status: 'utkast',
    title,
    calendarAt: new Date(updatedMs).toISOString(),
    reviewHref: publiseringsstudioNewsletterDraftHref(draft.id),
    reviewHrefExternal: false,
    schedulePending: true,
    subtitle: 'Uplanlagt lokalt nyhetsbrev-utkast',
  };
}

export function mapLocalSomeDraftToCalendarItem(
  draft: SomeDraftRow,
  now: Date,
): EditorialCalendarItem | null {
  const scheduledMs = parseIsoMs(draft.scheduledAt);
  if (scheduledMs === null) return null;
  const nowMs = now.getTime();
  const status: EditorialCalendarStatus =
    draft.workflowStatus === 'godkjent' || draft.workflowStatus === 'til_godkjenning'
      ? 'planlagt'
      : draft.workflowStatus === 'scheduled' || scheduledMs > nowMs
        ? 'planlagt'
        : 'utkast';

  const title = draft.relatedTitle?.trim() || draft.bodyText.trim().slice(0, 120) || 'SoMe-utkast';
  return {
    id: `some:local:${draft.id}`,
    channel: 'some',
    status,
    title,
    calendarAt: new Date(scheduledMs).toISOString(),
    reviewHref: publiseringsstudioSomeDraftHref(draft.id),
    reviewHrefExternal: false,
    subtitle: 'Lokalt SoMe-utkast',
  };
}

export function mapLocalNewsletterDraftToCalendarItem(
  draft: NewsletterDraftRow,
  now: Date,
): EditorialCalendarItem | null {
  const scheduledMs = parseIsoMs(draft.scheduledAt);
  if (scheduledMs === null) return null;
  const nowMs = now.getTime();
  const status: EditorialCalendarStatus =
    draft.workflowStatus === 'scheduled' || scheduledMs > nowMs ? 'planlagt' : 'utkast';

  const title = draft.subject.trim() || 'Nyhetsbrev-utkast';
  return {
    id: `nyhetsbrev:local:${draft.id}`,
    channel: 'nyhetsbrev',
    status,
    title,
    calendarAt: new Date(scheduledMs).toISOString(),
    reviewHref: publiseringsstudioNewsletterDraftHref(draft.id),
    reviewHrefExternal: false,
    subtitle: 'Lokalt nyhetsbrev-utkast',
  };
}

export function mapPostizPostToCalendarItem(row: PostizPostRow): EditorialCalendarItem | null {
  const id = row.id?.trim();
  if (!id) return null;
  const reviewHref = postizPostAdminUrl(id);
  if (!reviewHref) return null;

  const state = (row.state ?? '').toUpperCase();
  let status: EditorialCalendarStatus;
  switch (state) {
    case 'DRAFT':
      status = 'utkast';
      break;
    case 'QUEUE':
      status = 'planlagt';
      break;
    case 'PUBLISHED':
      status = 'publisert';
      break;
    case 'ERROR':
      status = 'utkast';
      break;
    default:
      status = 'utkast';
  }

  return {
    id: `some:${id}`,
    channel: 'some',
    status,
    title: trimPostizContent(row.content),
    calendarAt: pickCalendarAt(row.publishDate),
    reviewHref,
    reviewHrefExternal: true,
    rescheduleDisabled: true,
    subtitle: row.integration?.name?.trim() || null,
  };
}

export function channelMetaFromFetch<T>(
  result: { ok: true; data: T } | { ok: false; reason: 'not_configured' | 'unavailable' },
): EditorialChannelMeta {
  if (result.ok) return { state: 'ok' };
  return result.reason === 'not_configured'
    ? { state: 'not_configured', message: 'Ikke konfigurert' }
    : { state: 'unavailable', message: 'Utilgjengelig' };
}

export function mergeUniqueCalendarItems(items: EditorialCalendarItem[]): EditorialCalendarItem[] {
  const byId = new Map<string, EditorialCalendarItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.calendarAt) - Date.parse(a.calendarAt),
  );
}
