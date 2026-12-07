import { DEFAULT_BATCH_HEARTBEAT_MS } from './batch-heartbeat';
import { DEFAULT_BATCH_DEADLINE_MS, DEFAULT_BATCH_MAX_ATTEMPTS } from './batch-runner';
import {
  DEFAULT_BATCH_IN_FLIGHT_MS,
  DEFAULT_PROGRESS_WATCHDOG_MS,
} from './progress-watchdog';

function readPositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
}

/** Runtime batch guard defaults (env overrides; CLI wiring requires script deploy). */
export function resolveBatchGuardsFromEnv(): {
  batchHeartbeatMs: number;
  batchDeadlineMs: number;
  batchMaxAttempts: number;
  batchInFlightWatchdogMs: number;
  progressWatchdogMs: number;
} {
  return {
    batchHeartbeatMs: readPositiveIntEnv(
      'EMBED_BACKFILL_BATCH_HEARTBEAT_MS',
      DEFAULT_BATCH_HEARTBEAT_MS,
    ),
    batchDeadlineMs: readPositiveIntEnv(
      'EMBED_BACKFILL_BATCH_DEADLINE_MS',
      DEFAULT_BATCH_DEADLINE_MS,
    ),
    batchMaxAttempts: readPositiveIntEnv(
      'EMBED_BACKFILL_BATCH_MAX_ATTEMPTS',
      DEFAULT_BATCH_MAX_ATTEMPTS,
    ),
    batchInFlightWatchdogMs: readPositiveIntEnv(
      'EMBED_BACKFILL_BATCH_IN_FLIGHT_MS',
      DEFAULT_BATCH_IN_FLIGHT_MS,
    ),
    progressWatchdogMs: readPositiveIntEnv(
      'EMBED_BACKFILL_PROGRESS_WATCHDOG_MS',
      DEFAULT_PROGRESS_WATCHDOG_MS,
    ),
  };
}