export const GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS_KEY = 'godkjenning_queue_auto_archive_days';

export const DEFAULT_GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS = 7;

export const AUTO_ARCHIVE_REASON_NB = 'auto-arkivert etter 7 dager';

export function parseGodkjenningQueueAutoArchiveDays(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const days = Math.floor(raw);
    if (days >= 1 && days <= 90) return days;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const days = Math.floor(Number(raw.trim()));
    if (Number.isFinite(days) && days >= 1 && days <= 90) return days;
  }
  return DEFAULT_GODKJENNING_QUEUE_AUTO_ARCHIVE_DAYS;
}

export function autoArchiveReasonForDays(days: number): string {
  return `auto-arkivert etter ${days} dager`;
}

/** Hurtigspor: auto-genererte kanaler fra blogg-godkjenning — ikke auto-arkiver første 15 min. */
export const HURTIGSPOR_HOLD_MS = 15 * 60 * 1000;