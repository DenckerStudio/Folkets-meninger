/**
 * Faner for «Datakilder og indeks» (fm-admin 3C).
 */

export const ADMIN_DATAKILDER_INDEKS_TABS = [
  { id: 'kilder', label: 'Kilder' },
  { id: 'meilisearch', label: 'Meilisearch' },
  { id: 'embeddings', label: 'Embeddings' },
] as const;

export type AdminDatakilderIndeksTabId = (typeof ADMIN_DATAKILDER_INDEKS_TABS)[number]['id'];

const LEGACY_TAB_ALIASES: Record<string, AdminDatakilderIndeksTabId> = {
  kilder: 'kilder',
  meilisearch: 'meilisearch',
  meili: 'meilisearch',
  embeddings: 'embeddings',
  embedding: 'embeddings',
  indeks: 'meilisearch',
};

export function isAdminDatakilderIndeksTabId(
  value: string,
): value is AdminDatakilderIndeksTabId {
  return ADMIN_DATAKILDER_INDEKS_TABS.some((tab) => tab.id === value);
}

export function resolveAdminDatakilderIndeksTabId(
  raw: string | null | undefined,
): AdminDatakilderIndeksTabId {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return 'kilder';
  }
  if (isAdminDatakilderIndeksTabId(trimmed)) {
    return trimmed;
  }
  return LEGACY_TAB_ALIASES[trimmed] ?? 'kilder';
}

export function datakilderIndeksHref(
  tab?: AdminDatakilderIndeksTabId,
  basePath = '/dashboard/admin/data/datakilder-indeks',
): string {
  const resolved = tab ?? 'kilder';
  if (resolved === 'kilder') {
    return basePath;
  }
  return `${basePath}?fane=${encodeURIComponent(resolved)}`;
}