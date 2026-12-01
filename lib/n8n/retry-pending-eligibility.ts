/** Matcher n8n_list_issues_missing_ai_summary (20261021140000): maks 5 forsøk, 15 min backoff. */
export const AI_SUMMARY_MAX_GENERATION_ATTEMPTS = 5;
export const AI_SUMMARY_ATTEMPT_BACKOFF_MS = 15 * 60 * 1000;

export function isAiSummaryAttemptBackoffEligible(
  lastAttemptAt: string | null | undefined,
  nowMs: number,
): boolean {
  if (lastAttemptAt == null) return true;
  const lastMs = Date.parse(lastAttemptAt);
  if (!Number.isFinite(lastMs)) return true;
  return nowMs - lastMs >= AI_SUMMARY_ATTEMPT_BACKOFF_MS;
}

export function isAiSummaryGenerationQueueEligible(
  attempts: number | null | undefined,
  lastAttemptAt: string | null | undefined,
  nowMs: number,
): boolean {
  const count = attempts ?? 0;
  if (count >= AI_SUMMARY_MAX_GENERATION_ATTEMPTS) return false;
  return isAiSummaryAttemptBackoffEligible(lastAttemptAt, nowMs);
}

export function isAiSummaryRegenerationQueueEligible(
  attempts: number | null | undefined,
  lastAttemptAt: string | null | undefined,
  nowMs: number,
): boolean {
  return isAiSummaryGenerationQueueEligible(attempts, lastAttemptAt, nowMs);
}