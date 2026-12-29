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

/** Paragraph-level Lovdata URL when we know the official label or relative data-lovdata-URL path. */
export function lovdataParagraphPublicUrl(
  dokid: string,
  paragraphRef: string,
  dataLovdataUrl?: string | null,
): string {
  const trimmedPath = dataLovdataUrl?.trim().replace(/^\/+/, '');
  if (
    trimmedPath &&
    (trimmedPath.startsWith('NL/') ||
      trimmedPath.startsWith('SF/') ||
      trimmedPath.startsWith('DEL/') ||
      trimmedPath.startsWith('INS/'))
  ) {
    return `https://lovdata.no/dokument/${trimmedPath}`;
  }
  const ref = paragraphRef.trim();
  if (!ref || ref === 'innledning') return lovdataPublicUrl(dokid);
  const base = dokid.replace(/^\/+/, '');
  const segment = ref.includes('/') ? ref : encodeURIComponent(ref);
  return `https://lovdata.no/dokument/${base}/${segment}`;
}