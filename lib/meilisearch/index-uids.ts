/** Indekser som n8n «Folkets: Meilisearch + CPU-embed synk» fyller hver 3. time. */
export const TVERRSOK_N8N_INDEX_UIDS = [
  'stortinget_issues',
  'stortinget_hearings',
  'media_appearances',
  'blog_posts',
] as const;

export type TverrsokN8nIndexUid = (typeof TVERRSOK_N8N_INDEX_UIDS)[number];

export function isTverrsokN8nIndexUid(value: string): value is TverrsokN8nIndexUid {
  return (TVERRSOK_N8N_INDEX_UIDS as readonly string[]).includes(value);
}
