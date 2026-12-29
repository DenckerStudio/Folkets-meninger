import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';
import { isThreadManuallyEdited } from '@/lib/admin/publishing-studio/some-motor/thread-manual-edit';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

export type BlogSomeComposeReceiptStatus = 'pending' | 'ready' | 'failed';

export type BlogIngestComposeDisposition = 'duplicate' | 'composing' | 'retry';

const DEFAULT_BLOG_COMPOSE_PENDING_TIMEOUT_MS = 30 * 60 * 1000;

export function blogComposePendingTimeoutMs(): number {
  const raw = process.env.SOME_BLOG_COMPOSE_PENDING_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_BLOG_COMPOSE_PENDING_TIMEOUT_MS;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_BLOG_COMPOSE_PENDING_TIMEOUT_MS;
}

export function blogComposeStatusFromReceipt(
  receipt: Record<string, unknown> | null | undefined,
): BlogSomeComposeReceiptStatus | null {
  const raw = receipt?.blogComposeStatus;
  return raw === 'pending' || raw === 'ready' || raw === 'failed' ? raw : null;
}

export function someDraftProtectedFromAutoThreadOverwrite(draft: {
  workflowStatus: PublishingWorkflowStatus;
  scheduledAt: string | null;
  postizDraftRef?: string | null;
  internalFactReceipt?: Record<string, unknown> | null;
}): boolean {
  if (isThreadManuallyEdited(draft.internalFactReceipt)) return true;
  if (draft.workflowStatus === 'avvist') return true;
  if (draft.workflowStatus === 'godkjent') return true;
  if (draft.workflowStatus === 'scheduled') return true;
  if (draft.scheduledAt?.trim()) return true;
  if (draft.postizDraftRef?.trim()) return true;
  return false;
}

export function resolveBlogIngestComposeDisposition(
  receipt: Record<string, unknown> | null | undefined,
): BlogIngestComposeDisposition {
  const status = blogComposeStatusFromReceipt(receipt ?? {});
  if (status === 'failed') return 'retry';
  if (status === 'pending') return 'composing';
  return 'duplicate';
}

export function mergeBlogComposeReceipt(
  existing: Record<string, unknown> | null | undefined,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  return { ...(existing ?? {}), ...patch };
}

export function someDraftAllowsBlogBackgroundCompose(draft: SomeDraftRow): boolean {
  if (someDraftProtectedFromAutoThreadOverwrite(draft)) return false;
  const status = blogComposeStatusFromReceipt(draft.internalFactReceipt ?? {});
  if (status === 'ready') return false;
  return status === 'pending' || status === 'failed';
}

/** Ingest pågår — ikke rør utkastet (heller ikke quality_gate) før timeout. */
export function someDraftQualityRefreshShouldSkipEntirely(
  draft: SomeDraftRow,
  now = new Date(),
): boolean {
  if (blogComposeStatusFromReceipt(draft.internalFactReceipt ?? {}) !== 'pending') return false;
  const updatedMs = Date.parse(draft.updatedAt);
  if (!Number.isFinite(updatedMs)) return true;
  return now.getTime() - updatedMs < blogComposePendingTimeoutMs();
}

export function someDraftAllowsQualityRefreshThreadRegen(
  draft: SomeDraftRow,
  now = new Date(),
): boolean {
  if (someDraftProtectedFromAutoThreadOverwrite(draft)) return false;
  if (someDraftQualityRefreshShouldSkipEntirely(draft, now)) return false;
  return true;
}