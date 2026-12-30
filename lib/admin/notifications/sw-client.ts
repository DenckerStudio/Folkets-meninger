/**
 * Delbar logikk for fm-admin service worker (testes her; speiles i public/sw.js).
 */

import { varslerFallbackPathForNotificationId } from '@/lib/admin/notifications/mark-read-client';

export const FM_ADMIN_NAVIGATE_MESSAGE_TYPE = 'fm-admin:navigate';

export type PushPayloadData = {
  id?: string;
  url?: string | null;
  type?: string;
};

export type ParsedPushPayload = {
  title: string;
  data: PushPayloadData;
};

const UNSAFE_URL_CHARS = /[\u0000-\u001F\u007F\\]/;

export function resolveAdminNotificationUrlOrigin(): string {
  const candidate =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (candidate) {
    try {
      return new URL(candidate).origin;
    } catch {
      // fall through
    }
  }
  return 'https://fm-admin.local';
}

export function isSafeAdminNotificationRelativeUrl(
  href: string | null | undefined,
  origin: string,
): boolean {
  if (href == null || href === '') return false;
  if (typeof href !== 'string') return false;
  const value = href.trim();
  if (!value.startsWith('/')) return false;
  if (value.startsWith('//')) return false;
  if (value.includes('://')) return false;
  if (UNSAFE_URL_CHARS.test(value)) return false;

  try {
    const resolved = new URL(value, origin);
    if (resolved.origin !== origin) return false;
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return false;
    return true;
  } catch {
    return false;
  }
}

export function isAllowedNotificationClickUrl(
  href: string | null | undefined,
  origin: string,
): boolean {
  return isSafeAdminNotificationRelativeUrl(href, origin);
}

export function resolveNotificationClickPath(
  href: string | null | undefined,
  origin: string,
): string {
  return resolveNotificationClickTarget({ url: href }, origin);
}

export type NotificationClickData = {
  url?: string | null;
  id?: string;
};

export function resolveNotificationClickTarget(
  data: NotificationClickData | null | undefined,
  origin: string,
): string {
  const url = data?.url;
  if (typeof url === 'string' && isSafeAdminNotificationRelativeUrl(url, origin)) {
    return url.trim();
  }
  return varslerFallbackPathForNotificationId(data?.id);
}

export function resolveNotificationClickAbsoluteUrl(
  data: NotificationClickData | null | undefined,
  origin: string,
): string {
  const path = resolveNotificationClickTarget(data, origin);
  return new URL(path, origin).href;
}

export function buildFmAdminNavigateMessage(
  path: string,
  notificationId?: string,
): { type: typeof FM_ADMIN_NAVIGATE_MESSAGE_TYPE; url: string; notificationId?: string } {
  const message: {
    type: typeof FM_ADMIN_NAVIGATE_MESSAGE_TYPE;
    url: string;
    notificationId?: string;
  } = { type: FM_ADMIN_NAVIGATE_MESSAGE_TYPE, url: path };
  const id = notificationId?.trim();
  if (id) message.notificationId = id;
  return message;
}


export function parsePushEventPayload(raw: unknown, origin: string): ParsedPushPayload | null {
  if (raw == null || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const title = typeof record.title === 'string' ? record.title.trim() : '';
  if (!title) return null;

  const dataRaw = record.data;
  const data: PushPayloadData = {};
  if (dataRaw != null && typeof dataRaw === 'object') {
    const d = dataRaw as Record<string, unknown>;
    if (typeof d.id === 'string') data.id = d.id;
    if (typeof d.type === 'string') data.type = d.type;
    if (d.url === null) {
      data.url = null;
    } else if (typeof d.url === 'string') {
      data.url = isSafeAdminNotificationRelativeUrl(d.url, origin) ? d.url.trim() : null;
    }
  }

  return { title, data };
}

export function notificationTagFromPayload(payload: ParsedPushPayload): string {
  const type = payload.data.type?.trim();
  return type && type.length > 0 ? `fm-admin-${type}` : 'fm-admin-notification';
}