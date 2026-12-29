import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';

export type NewsletterDraftDbRow = Record<string, unknown> & {
  items?: unknown;
};

export function rawItemsFromNewsletterDbRow(row: NewsletterDraftDbRow): unknown {
  return row.items;
}

export function rowHasNullishItems(row: NewsletterDraftDbRow): boolean {
  return row.items === undefined || row.items === null;
}