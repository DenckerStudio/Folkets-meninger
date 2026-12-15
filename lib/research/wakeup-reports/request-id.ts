import { createHash } from 'node:crypto';

function formatPeriodStart(now: Date, windowDays: number): string {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const offsetDays = Math.floor(start.getTime() / 86_400_000) % windowDays;
  start.setUTCDate(start.getUTCDate() - offsetDays);
  return start.toISOString().slice(0, 10);
}

/**
 * Deterministisk request_id per tema og idempotensvindu (stabilt innen perioden).
 */
export function buildWakeupReportRequestId(input: {
  researchTopicId: string;
  now?: Date;
  windowDays: number;
}): string {
  const now = input.now ?? new Date();
  const periodStart = formatPeriodStart(now, input.windowDays);
  const digest = createHash('sha256')
    .update(`wakeup:${input.researchTopicId}:${periodStart}`)
    .digest('hex')
    .slice(0, 32);
  return `wakeup-${digest}`;
}