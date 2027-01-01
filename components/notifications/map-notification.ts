import { formatDate, osloCalendarDayKey, osloCalendarDaysBetween } from '@/lib/format/date';

export type ApiNotification = {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  created_at: string;
  read_at: string | null;
  channel: string;
  type: string;
};

export type InboxKind = 'case' | 'topic' | 'reply' | 'hearing' | 'vote' | 'general';
export type InboxItem = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  unread: boolean;
  archived: boolean;
  kind: InboxKind;
  channel: string;
  categoryLabel: string;
};

export type InboxTab = 'all' | 'unread' | 'archived';
export type InboxFilter = 'all' | 'categories' | 'labels' | 'other';

function kindFor(channel: string, type: string): InboxKind {
  if (/due|deadline|hearing|horing/i.test(type)) return 'hearing';
  if (/reply|comment|opinion/i.test(type)) return 'reply';
  if (/vote|poll|avstemning/i.test(type)) return 'vote';
  if (channel === 'labels') return 'topic';
  if (channel === 'categories') return 'case';
  return 'general';
}

/** Notifications navigate within this application; never execute a payload as a URL. */
export function safeNotificationHref(raw: string | null): string | null {
  const value = raw?.trim();
  if (!value || value.includes(String.fromCharCode(92)) || [...value].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127) || value.startsWith('//')) return null;
  try {
    const url = new URL(value, 'https://folkets-meninger.no');
    if (!['https://folkets-meninger.no', 'https://www.folkets-meninger.no'].includes(url.origin) ||
        url.username || url.password || url.pathname.startsWith('//') || (!value.startsWith('/') && !/^https:\/\//i.test(value))) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function mapApiNotification(n: ApiNotification, archivedIds: Set<string>): InboxItem {
  const kind = kindFor(n.channel, n.type);
  return {
    id: n.id,
    title: n.title.trim() || 'Varsel fra Folkets Meninger',
    body: n.body?.trim() || null,
    href: safeNotificationHref(n.url),
    createdAt: n.created_at,
    unread: !n.read_at,
    archived: archivedIds.has(n.id),
    kind,
    channel: n.channel || 'other',
    categoryLabel: n.channel === 'labels' ? 'Emner' : n.channel === 'categories' ? 'Hjertesaker' :
      kind === 'hearing' ? 'Høring' : kind === 'reply' ? 'Diskusjon' : kind === 'vote' ? 'Avstemning' : 'Generelt',
  };
}

export function filterInbox(items: InboxItem[], tab: InboxTab, filter: InboxFilter): InboxItem[] {
  return items.filter((item) => {
    if (tab === 'archived' ? !item.archived : item.archived) return false;
    if (tab === 'unread' && !item.unread) return false;
    if (filter === 'other') return !['categories', 'labels'].includes(item.channel);
    return filter === 'all' || item.channel === filter;
  });
}

export function groupInbox(items: InboxItem[], now = new Date()) {
  const groups = new Map<string, { key: string; label: string; items: InboxItem[] }>();
  for (const item of items) {
    const date = new Date(item.createdAt);
    const valid = Number.isFinite(date.getTime());
    const key = valid ? osloCalendarDayKey(date) : 'unknown';
    let group = groups.get(key);
    if (!group) {
      const diff = valid ? osloCalendarDaysBetween(date, now) : null;
      const label = diff === 0 ? 'I dag' : diff === 1 ? 'I går' : valid
        ? formatDate(date, { day: 'numeric', month: 'long', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) : 'Ukjent dato';
      group = { key, label, items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}
