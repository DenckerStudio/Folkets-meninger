import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { isBlogApprovalHoldingFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';
import {
  dedupeRawNewsletterItems,
  mergeRawNewsletterItems,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';

export type ClosedBlogApprovalHolding = {
  id: string;
  updatedAtAfterClose: string;
  workflowStatusAfterClose: string;
  itemsRaw: unknown;
  previousWorkflowStatus: string;
  previousInternalFactReceipt: Record<string, unknown>;
};

export function mergeClosedHoldingItemsRaw(closed: ClosedBlogApprovalHolding[]): unknown {
  let merged: unknown = [];
  for (const row of closed) {
    if (!Array.isArray(row.itemsRaw)) continue;
    for (const entry of row.itemsRaw) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as NewsletterDraftItem;
      const result = mergeRawNewsletterItems(merged, item);
      merged = result.items;
    }
  }
  return dedupeRawNewsletterItems(merged);
}

export function holdingFingerprintWeekSortKey(fingerprint: string | null | undefined): string {
  if (!fingerprint?.trim() || !isBlogApprovalHoldingFingerprint(fingerprint)) return '';
  const week = fingerprint.replace(/^blog_approval_newsletter_week:/, '');
  return week.trim();
}

export function sortOpenHoldingRowsForIngest<T extends { generationFingerprint: string | null }>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) =>
    holdingFingerprintWeekSortKey(a.generationFingerprint).localeCompare(
      holdingFingerprintWeekSortKey(b.generationFingerprint),
    ),
  );
}

export function buildReopenFactReceiptAfterFailedIngest(
  receipt: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...receipt };
  delete next.consumedByWeeklyIngest;
  delete next.consumedAt;
  delete next.consumedByWeeklyIngestFailed;
  return next;
}

export function logHoldingConsumeFailure(scope: string, detail: string): void {
  console.error(`[admin/newsletter-holding] ${scope}: ${detail}`);
}