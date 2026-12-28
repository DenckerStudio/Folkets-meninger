import {
  isPostizCalendarConfigured,
  resolvePostizApiBase,
  resolvePostizAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { fetchJsonWithTimeout } from '@/lib/admin/redaksjonell-kalender/http';
import {
  mapPostizPostToCalendarItem,
  type PostizPostRow,
} from '@/lib/admin/redaksjonell-kalender/normalize';
import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { SOME_CHANNEL_LABELS } from '@/lib/admin/publishing-studio/channels';
import { formatScheduledAtNb } from '@/lib/admin/publishing-studio/draft-state';

export type PostizChannelStatusRow = {
  channel: PublishingStudioUiSomeChannel;
  label: string;
  syncConfigured: boolean;
};

export type PostizQueueRow = {
  postId: string;
  title: string;
  scheduledAt: string | null;
  scheduledLabel: string | null;
  channelLabel: string | null;
  state: string;
  hasError: boolean;
};

export type PostizStudioOverview =
  | {
      ok: true;
      configured: boolean;
      channels: PostizChannelStatusRow[];
      queue: PostizQueueRow[];
      errors: PostizQueueRow[];
    }
  | {
      ok: false;
      configured: boolean;
      error: string;
    };

function envIntegrationId(channel: PublishingStudioUiSomeChannel): boolean {
  const key = `POSTIZ_INTEGRATION_ID_${channel.toUpperCase()}`;
  return Boolean(process.env[key]?.trim());
}

function channelStatuses(): PostizChannelStatusRow[] {
  const channels: PublishingStudioUiSomeChannel[] = ['x', 'bluesky'];
  return channels.map((channel) => ({
    channel,
    label: SOME_CHANNEL_LABELS[channel],
    syncConfigured: envIntegrationId(channel),
  }));
}

function mapQueueRow(row: PostizPostRow): PostizQueueRow | null {
  const item = mapPostizPostToCalendarItem(row);
  if (!item) return null;
  const state = (row.state ?? '').toUpperCase() || 'DRAFT';
  const postId = row.id?.trim() ?? '';
  return {
    postId,
    title: item.title,
    scheduledAt: row.publishDate?.trim() || null,
    scheduledLabel: formatScheduledAtNb(row.publishDate),
    channelLabel: row.integration?.name?.trim() || null,
    state,
    hasError: state === 'ERROR',
  };
}

/** Native Postiz-oversikt for Publiseringsstudio (ingen iframe). */
export async function loadPostizStudioOverview(now = new Date()): Promise<PostizStudioOverview> {
  const configured = isPostizCalendarConfigured();
  const channels = channelStatuses();

  if (!configured) {
    return {
      ok: true,
      configured: false,
      channels,
      queue: [],
      errors: [],
    };
  }

  const from = new Date(now);
  from.setDate(from.getDate() - 7);
  const to = new Date(now);
  to.setDate(to.getDate() + 21);

  const base = resolvePostizApiBase();
  const auth = resolvePostizAuthHeader();
  if (!base || !auth) {
    return {
      ok: false,
      configured: true,
      error: 'Postiz API er ikke konfigurert.',
    };
  }

  const params = new URLSearchParams({
    startDate: from.toISOString(),
    endDate: to.toISOString(),
  });

  let rawPosts: PostizPostRow[] = [];
  try {
    const url = `${base.replace(/\/+$/, '')}/posts?${params.toString()}`;
    const json = await fetchJsonWithTimeout<{ posts?: PostizPostRow[] }>(url, {
      method: 'GET',
      headers: { Authorization: auth, Accept: 'application/json' },
    });
    rawPosts = json.posts ?? [];
  } catch {
    return {
      ok: false,
      configured: true,
      error: 'Postiz svarer ikke akkurat nå. Prøv igjen om litt.',
    };
  }

  const queue = rawPosts
    .map(mapQueueRow)
    .filter((row): row is PostizQueueRow => row !== null)
  const errors = queue.filter((row) => row.hasError);

  return {
    ok: true,
    configured: true,
    channels,
    queue,
    errors,
  };
}