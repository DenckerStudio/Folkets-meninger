/**
 * Payload array rows for relatedSakIds / relatedHoringIds use a nested field named `id`, which
 * becomes the varchar PRIMARY KEY on `posts_related_*` (globally unique across all posts).
 * We encode `${postSlug}::${entityId}` on write so two posts can reference the same sak/høring.
 */

export const PAYLOAD_RELATED_ROW_ID_SEP = '::';

export function encodePayloadRelatedRowId(postSlug: string, entityId: string): string {
  const slug = postSlug.trim();
  const id = entityId.trim();
  return `${slug}${PAYLOAD_RELATED_ROW_ID_SEP}${id}`;
}

/** Strip post-scoped prefix; plain ids (legacy rows) pass through unchanged. */
export function decodePayloadRelatedEntityId(storedRowId: string): string {
  const trimmed = storedRowId.trim();
  if (!trimmed) return '';
  const sep = trimmed.lastIndexOf(PAYLOAD_RELATED_ROW_ID_SEP);
  if (sep === -1) return trimmed;
  return trimmed.slice(sep + PAYLOAD_RELATED_ROW_ID_SEP.length);
}

export function payloadRelatedRowIdMatchesEntity(storedRowId: string, entityId: string): boolean {
  const entity = entityId.trim();
  if (!entity) return false;
  const stored = storedRowId.trim();
  if (!stored) return false;
  return stored === entity || stored.endsWith(`${PAYLOAD_RELATED_ROW_ID_SEP}${entity}`);
}

export function buildPayloadRelatedIdRows(
  postSlug: string,
  entityIds: string[],
): Array<{ id: string }> {
  return entityIds.map((entityId) => ({
    id: encodePayloadRelatedRowId(postSlug, entityId),
  }));
}

export function decodePayloadRelatedEntityIds(rows: Array<{ id?: string | null }> | null | undefined): string[] {
  return (rows ?? []).map((row) => decodePayloadRelatedEntityId(row.id ?? '')).filter(Boolean);
}

export function payloadPostReferencesEntity(
  rows: Array<{ id?: string | null }> | null | undefined,
  entityId: string,
): boolean {
  return (rows ?? []).some((row) => payloadRelatedRowIdMatchesEntity(row.id ?? '', entityId));
}

/**
 * Payload REST `where` flags that match both legacy plain ids and encoded `slug::id` rows.
 * Use on relatedSakIds.id or relatedHoringIds.id.
 */
export function payloadWhereRelatedEntityId(
  fieldPath: 'relatedSakIds' | 'relatedHoringIds',
  entityId: string,
): Record<string, string> {
  const id = entityId.trim();
  return {
    [`where[or][0][${fieldPath}.id][equals]`]: id,
    [`where[or][1][${fieldPath}.id][contains]`]: `${PAYLOAD_RELATED_ROW_ID_SEP}${id}`,
  };
}