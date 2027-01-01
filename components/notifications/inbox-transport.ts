import type { ApiNotification } from './map-notification';

export const NOTIFICATION_INBOX_PATH = '/dashboard/varsler';
export type MarkReadAction = { action: 'mark_read'; ids: string[] } | { action: 'mark_all_read' };

export type InboxTransport = {
  list: (limit: number, signal?: AbortSignal) => Promise<ApiNotification[]>;
  unreadCount: (signal?: AbortSignal) => Promise<number>;
  markRead: (action: MarkReadAction) => Promise<void>;
};

export class InboxRequestError extends Error {
  constructor(public status: number) {
    super('Varsler kunne ikke hentes eller oppdateres.');
  }
}

async function responseJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new InboxRequestError(response.status);
  return response.json();
}

function validRow(value: unknown): value is ApiNotification {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && !!row.id && typeof row.title === 'string' &&
    typeof row.channel === 'string' && typeof row.type === 'string' && typeof row.created_at === 'string' &&
    (row.body === null || typeof row.body === 'string') && (row.url === null || typeof row.url === 'string') &&
    (row.read_at === null || typeof row.read_at === 'string');
}

export function makeInboxTransport(fetcher: typeof fetch = fetch): InboxTransport {
  return {
    async list(limit, signal) {
      const json = await responseJson(await fetcher(`/api/notifications?limit=${limit}`, { cache: 'no-store', signal })) as { notifications?: unknown } | null;
      if (!json || !Array.isArray(json.notifications) || !json.notifications.every(validRow)) throw new InboxRequestError(502);
      return json.notifications;
    },
    async unreadCount(signal) {
      const json = await responseJson(await fetcher('/api/notifications/unread-count', { cache: 'no-store', signal })) as { count?: unknown } | null;
      if (!json || typeof json.count !== 'number' || !Number.isSafeInteger(json.count) || json.count < 0) throw new InboxRequestError(502);
      return json.count;
    },
    async markRead(action) {
      const json = await responseJson(await fetcher('/api/notifications', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(action),
      })) as { ok?: unknown } | null;
      if (json?.ok !== true) throw new InboxRequestError(502);
    },
  };
}
