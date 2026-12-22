import { isNotificationChannel, type NotificationChannel } from '@/lib/notifications/channels';

export type OpsNotificationBody = {
  userId: string;
  type: string;
  channel: NotificationChannel;
  title: string;
  body?: string | null;
  url?: string | null;
  data?: Record<string, unknown>;
  delivery?: 'in_app_only' | 'email_only' | 'both';
  origin?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseOpsNotificationBody(
  value: unknown,
): { ok: true; input: OpsNotificationBody } | { ok: false; error: string } {
  if (!isRecord(value)) {
    return { ok: false, error: 'Ugyldig JSON' };
  }

  const userId = typeof value.userId === 'string' ? value.userId.trim() : '';
  const type = typeof value.type === 'string' ? value.type.trim() : '';
  const channelRaw = typeof value.channel === 'string' ? value.channel.trim() : '';
  const title = typeof value.title === 'string' ? value.title.trim() : '';

  if (!userId) return { ok: false, error: 'userId mangler' };
  if (!type) return { ok: false, error: 'type mangler' };
  if (!title) return { ok: false, error: 'title mangler' };

  if (!isNotificationChannel(channelRaw)) {
    return { ok: false, error: 'Ugyldig channel' };
  }

  const delivery =
    value.delivery === 'email_only' || value.delivery === 'in_app_only' || value.delivery === 'both'
      ? value.delivery
      : 'both';

  return {
    ok: true,
    input: {
      userId,
      type,
      channel: channelRaw as NotificationChannel,
      title,
      body: typeof value.body === 'string' ? value.body : null,
      url: typeof value.url === 'string' ? value.url : null,
      data: isRecord(value.data) ? value.data : {},
      delivery,
      origin: typeof value.origin === 'string' ? value.origin : null,
    },
  };
}