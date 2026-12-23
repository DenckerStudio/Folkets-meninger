import { createHash } from 'node:crypto';
import { PDF_TEMPLATE_VERSION } from '@/lib/pdf/config';

export type PdfCacheKind = 'sak' | 'blogg';

export function pdfContentHash(parts: string[]): string {
  return createHash('sha256')
    .update([PDF_TEMPLATE_VERSION, ...parts].join('\n'), 'utf8')
    .digest('hex');
}

/** Storage object path: `<kind>/<slug-or-id>-<hash-prefix>.pdf` */
export function pdfCacheObjectPath(kind: PdfCacheKind, slugOrId: string, contentHash: string): string {
  const safeId = slugOrId.trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-');
  const prefix = contentHash.slice(0, 16);
  return `${kind}/${safeId}-${prefix}.pdf`;
}