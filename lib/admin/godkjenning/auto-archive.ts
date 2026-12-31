import {
  autoArchiveReasonForDays,
  HURTIGSPOR_HOLD_MS,
  parseGodkjenningQueueAutoArchiveDays,
} from '@/lib/admin/godkjenning/queue-settings';
import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

export type AutoArchiveCandidateMeta = {
  /** @deprecated Bruk resolveAutoArchiveQueuedAt. */
  queuedAt?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  lastRestoredAt?: string | null;
  workflowStatus?: string | null;
  /** publishing_some_drafts.auto_source_kind */
  autoSourceKind?: string | null;
  generationFingerprint?: string | null;
  scheduledAt?: string | null;
};

export type AutoArchiveExclusionReason =
  | 'not_pending'
  | 'too_young'
  | 'scheduled_or_approved'
  | 'hurtigspor_hold'
  | 'weekly_newsletter'
  | 'future_scheduled'
  | 'active_archive_row';

export function isWeeklyNewsletterFingerprint(fingerprint: string | null | undefined): boolean {
  const fp = fingerprint?.trim() ?? '';
  return fp.startsWith('weekly_newsletter:');
}

export function resolveAutoArchiveQueuedAt(
  item: EditorialQueueItem,
  meta: AutoArchiveCandidateMeta,
): string {
  const candidates: number[] = [];
  for (const iso of [
    meta.createdAt,
    meta.updatedAt,
    meta.queuedAt,
    item.updatedAt,
    meta.lastRestoredAt,
  ]) {
    const ms = Date.parse(iso ?? '');
    if (Number.isFinite(ms)) candidates.push(ms);
  }
  if (candidates.length === 0) return item.updatedAt;
  return new Date(Math.max(...candidates)).toISOString();
}

export function shouldExcludeFromAutoArchive(
  item: EditorialQueueItem,
  meta: AutoArchiveCandidateMeta,
  options: {
    now: Date;
    archiveDays: number;
    activeArchiveKeys?: Set<string>;
  },
): AutoArchiveExclusionReason | null {
  if (options.activeArchiveKeys?.has(item.key)) return 'active_archive_row';
  if (!editorialQueueItemNeedsOwnerApproval(item)) return 'not_pending';

  const scheduledMs = Date.parse(meta.scheduledAt ?? '');
  if (Number.isFinite(scheduledMs) && scheduledMs > options.now.getTime()) {
    return 'future_scheduled';
  }

  const queuedAt = resolveAutoArchiveQueuedAt(item, meta);
  const queuedMs = Date.parse(queuedAt);
  if (!Number.isFinite(queuedMs)) return 'too_young';

  const ageMs = options.now.getTime() - queuedMs;
  const minAgeMs = options.archiveDays * 24 * 60 * 60 * 1000;

  const wf = meta.workflowStatus?.trim();
  if (wf === 'godkjent' || wf === 'scheduled') return 'scheduled_or_approved';

  if (item.contentType === 'nyhetsbrev-utkast' && isWeeklyNewsletterFingerprint(meta.generationFingerprint)) {
    return 'weekly_newsletter';
  }

  if (
    item.contentType === 'some-utkast' &&
    meta.autoSourceKind?.trim() &&
    ageMs < HURTIGSPOR_HOLD_MS
  ) {
    return 'hurtigspor_hold';
  }

  if (ageMs < minAgeMs) return 'too_young';

  return null;
}

export function listAutoArchiveCandidates(
  rows: Array<{ item: EditorialQueueItem; meta: AutoArchiveCandidateMeta }>,
  options: {
    now?: Date;
    archiveDays?: number;
    activeArchiveKeys?: Set<string>;
  } = {},
): EditorialQueueItem[] {
  const now = options.now ?? new Date();
  const archiveDays =
    options.archiveDays ?? parseGodkjenningQueueAutoArchiveDays(null);
  const activeArchiveKeys = options.activeArchiveKeys ?? new Set<string>();

  const out: EditorialQueueItem[] = [];
  for (const row of rows) {
    const exclusion = shouldExcludeFromAutoArchive(row.item, row.meta, {
      now,
      archiveDays,
      activeArchiveKeys,
    });
    if (!exclusion) out.push(row.item);
  }
  return out;
}

export function buildAutoArchiveReason(days: number): string {
  return autoArchiveReasonForDays(days);
}