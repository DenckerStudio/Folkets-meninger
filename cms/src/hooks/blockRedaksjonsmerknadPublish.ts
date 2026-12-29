import type { CollectionBeforeChangeHook } from 'payload';
import { APIError } from 'payload';
import { recordContainsRedaksjonsmerknad } from '@/lib/redaksjonsmerknad';

function mergedPublishRecord(
  data: Record<string, unknown>,
  originalDoc: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  const base = { ...(originalDoc ?? {}), ...data };
  for (const key of ['bodyMarkdown', 'excerpt', 'title'] as const) {
    if (data[key] === undefined && originalDoc?.[key] !== undefined) {
      base[key] = originalDoc[key];
    }
  }
  return base;
}

/** Hindrer publisering når redaksjonell slette-blokk fortsatt står i innlegget. */
export const blockRedaksjonsmerknadPublish: CollectionBeforeChangeHook = ({
  data,
  originalDoc,
}) => {
  if (!data || typeof data !== 'object') return data;
  const record = data as Record<string, unknown>;
  const nextStatus = record._status;
  if (nextStatus !== 'published') return data;

  const merged = mergedPublishRecord(record, originalDoc as Record<string, unknown> | undefined);
  if (recordContainsRedaksjonsmerknad(merged)) {
    throw new APIError(
      'Fjern REDAKSJONSMERKNAD-blokken i brødteksten før du publiserer blogginnlegget.',
      400,
    );
  }
  return data;
};