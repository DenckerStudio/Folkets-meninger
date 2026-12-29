import type { CollectionBeforeChangeHook } from 'payload';
import { APIError } from 'payload';

const REDAKSJONSMERKNAD_RE =
  /redeksjonsmerknad[\s\S]*slett hele denne blokken før publisering/i;

function textFieldsContainMerke(data: Record<string, unknown>): boolean {
  const fields = ['bodyMarkdown', 'excerpt', 'title'] as const;
  for (const key of fields) {
    const value = data[key];
    if (typeof value === 'string' && REDAKSJONSMERKNAD_RE.test(value)) {
      return true;
    }
  }
  return false;
}

/** Hindrer publisering når redaksjonell slette-blokk fortsatt står i innlegget. */
export const blockRedaksjonsmerknadPublish: CollectionBeforeChangeHook = ({ data, operation }) => {
  if (!data || typeof data !== 'object') return data;
  const record = data as Record<string, unknown>;
  const nextStatus = record._status;
  if (nextStatus !== 'published') return data;

  if (textFieldsContainMerke(record)) {
    throw new APIError(
      'Fjern REDAKSJONSMERKNAD-blokken i brødteksten før du publiserer blogginnlegget.',
      400,
    );
  }
  if (operation === 'update' || operation === 'create') {
    return data;
  }
  return data;
};