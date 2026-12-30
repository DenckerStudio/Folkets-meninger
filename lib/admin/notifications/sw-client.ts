/**
 * Delbar logikk for fm-admin service worker (testes her; speiles i public/sw.js).
 */

export type PushPayloadData = {
  id?: string;
  url?: string | null;
  type?: string;
};

export type ParsedPushPayload = {
  title: string;
  data: PushPayloadData;
};

export function isAllowedNotificationClickUrl(href: string | null | undefined): boolean {
  if (href == null || href === '') return false;
  if (!href.startsWith('/')) return false;
  if (href.startsWith('//')) return false;
  if (href.includes('://')) return false;
  return true;
}

export function resolveNotificationClickPath(href: string | null | undefined): string {
  if (typeof href !== 'string' || !isAllowedNotificationClickUrl(href)) {
    return '/dashboard/admin/varsler';
  }
  return href;
}

export function parsePushEventPayload(raw: unknown): ParsedPushPayload | null {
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
    if (d.url === null || typeof d.url === 'string') {
      data.url = isAllowedNotificationClickUrl(d.url) ? d.url : null;
    }
  }

  return { title, data };
}

export function notificationTagFromPayload(payload: ParsedPushPayload): string {
  const type = payload.data.type?.trim();
  return type && type.length > 0 ? `fm-admin-${type}` : 'fm-admin-notification';
}