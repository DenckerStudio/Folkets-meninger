import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';

export function normalizeNewsletterItemUrl(url: string): string {
  try {
    const parsed = new URL(url.trim());
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${path}`;
  } catch {
    return url.trim().replace(/\/+$/, '');
  }
}

export function blogSlugFromNewsletterItem(item: { id: string; url: string }): string | null {
  const id = item.id.trim();
  if (id.startsWith('blog:')) {
    const slug = id.slice('blog:'.length).trim();
    return slug || null;
  }
  try {
    const path = new URL(item.url.trim()).pathname.replace(/\/+$/, '');
    const match = path.match(/\/blogg\/([^/]+)$/);
    if (!match?.[1]) return null;
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function slugBoundariesMatch(a: string, b: string): boolean {
  return a === b;
}

export function newsletterItemsShareBlogIdentity(
  a: { id: string; url: string },
  b: { id: string; url: string },
): boolean {
  const slugA = blogSlugFromNewsletterItem(a);
  const slugB = blogSlugFromNewsletterItem(b);
  if (slugA && slugB && slugBoundariesMatch(slugA, slugB)) return true;
  const urlA = normalizeNewsletterItemUrl(a.url);
  const urlB = normalizeNewsletterItemUrl(b.url);
  return Boolean(urlA && urlB && urlA === urlB);
}

export function newsletterBodyHtmlContainsBlogSlug(bodyHtml: string, slug: string): boolean {
  const trimmed = slug.trim();
  if (!trimmed) return false;
  const encoded = encodeURIComponent(trimmed);
  const pattern = new RegExp(`/blogg/${escapeRegExp(encoded)}(?:["'/?]|\\s|<)`, 'i');
  return pattern.test(bodyHtml);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function mergeRawNewsletterItems(
  existingRaw: unknown,
  item: NewsletterDraftItem,
): { items: unknown; added: boolean } {
  const rows = Array.isArray(existingRaw) ? existingRaw.map((row) => ({ ...(row as object) })) : [];
  const exists = rows.some(
    (row) =>
      row &&
      typeof row === 'object' &&
      newsletterItemsShareBlogIdentity(row as { id: string; url: string }, item),
  );
  if (exists) {
    return { items: rows, added: false };
  }

  const payload: Record<string, unknown> = {
    ...(typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {}),
    id: item.id,
    kind: item.kind,
    title: item.title,
    url: item.url,
  };
  if (item.teaser) payload.teaser = item.teaser;
  if (item.eventDate) payload.eventDate = item.eventDate;

  rows.push(payload);
  return { items: rows, added: true };
}

export function newsletterItemsForHtmlFromRaw(itemsRaw: unknown): NewsletterDraftItem[] {
  if (!Array.isArray(itemsRaw)) return [];
  const out: NewsletterDraftItem[] = [];
  for (const entry of itemsRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const kind =
      row.kind === 'blog' || row.kind === 'sak' || row.kind === 'custom' ? row.kind : null;
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    const url = typeof row.url === 'string' ? row.url.trim() : '';
    if (!id || !kind || !title || !url) continue;
    out.push({
      id,
      kind,
      title,
      url,
      teaser: typeof row.teaser === 'string' ? row.teaser : null,
      eventDate: typeof row.eventDate === 'string' ? row.eventDate : null,
    });
  }
  return out;
}

export function subtractNewsletterItemsByIdentity(
  itemsRaw: unknown,
  removeRaw: unknown,
): unknown[] {
  const items = Array.isArray(itemsRaw) ? itemsRaw : [];
  const toRemove = Array.isArray(removeRaw) ? removeRaw : [];
  return items.filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const row = item as { id: string; url: string };
    return !toRemove.some(
      (rem) =>
        rem &&
        typeof rem === 'object' &&
        newsletterItemsShareBlogIdentity(row, rem as { id: string; url: string }),
    );
  });
}

export function mergeHoldingItemsRaw(snapshots: Array<{ itemsRaw: unknown }>): unknown {
  let merged: unknown = [];
  for (const snap of snapshots) {
    if (!Array.isArray(snap.itemsRaw)) continue;
    for (const entry of snap.itemsRaw) {
      if (!entry || typeof entry !== 'object') continue;
      const result = mergeRawNewsletterItems(merged, entry as NewsletterDraftItem);
      merged = result.items;
    }
  }
  return dedupeRawNewsletterItems(merged);
}

export function dedupeRawNewsletterItems(itemsRaw: unknown): unknown {
  if (!Array.isArray(itemsRaw)) return [];
  const out: unknown[] = [];
  for (const entry of itemsRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as { id: string; url: string };
    if (typeof row.id !== 'string' || typeof row.url !== 'string') continue;
    if (
      out.some(
        (prev) =>
          prev &&
          typeof prev === 'object' &&
          newsletterItemsShareBlogIdentity(prev as { id: string; url: string }, row),
      )
    ) {
      continue;
    }
    out.push(entry);
  }
  return out;
}