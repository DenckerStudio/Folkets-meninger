import { createHash } from 'node:crypto';

/** Meilisearch primary keys: letters, digits, hyphen, underscore only. */
export function lovdataMeiliDocumentId(
  dokid: string,
  paragraph: string,
  variantKey = '',
): string {
  const raw = `${dokid}::${paragraph}::${variantKey}`;
  return createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 40);
}

export function lovdataPublicUrl(dokid: string): string {
  const path = dokid.replace(/^\/+/, '');
  return `https://lovdata.no/dokument/${path}`;
}