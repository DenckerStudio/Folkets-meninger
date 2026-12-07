import { createBatchHeartbeat, type BatchHeartbeatContext } from './batch-heartbeat';

export const BATCH_DEADLINE_LOG_PREFIX = '[backfill-v2] batch-deadline';

export const DEFAULT_BATCH_DEADLINE_MS = 300_000;
export const DEFAULT_BATCH_MAX_ATTEMPTS = 3;

export type BatchRunnerTimers = {
  setTimeoutFn?: typeof setTimeout;
  clearTimeoutFn?: typeof clearTimeout;
  setIntervalFn?: (handler: () => void, delay?: number) => ReturnType<typeof setInterval>;
  clearIntervalFn?: typeof clearInterval;
  now?: () => number;
};

export type RunBatchWithGuardsOptions = BatchRunnerTimers & {
  deadlineMs: number;
  heartbeatMs: number;
  maxAttempts: number;
  log: (line: string) => void;
  exit?: (code: number) => never;
  heartbeatCtx: BatchHeartbeatContext;
};

export class BatchDeadlineError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`${BATCH_DEADLINE_LOG_PREFIX}: batch overskred ${Math.round(timeoutMs / 1000)}s`);
    this.name = 'BatchDeadlineError';
    this.timeoutMs = timeoutMs;
  }
}

function runWithDeadline<T>(
  deadlineMs: number,
  fn: () => Promise<T>,
  timers: BatchRunnerTimers,
): Promise<T> {
  const setTimeoutFn = timers.setTimeoutFn ?? setTimeout;
  const clearTimeoutFn = timers.clearTimeoutFn ?? clearTimeout;

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeoutFn(() => {
      reject(new BatchDeadlineError(deadlineMs));
    }, deadlineMs);

    void fn()
      .then(resolve, reject)
      .finally(() => {
        clearTimeoutFn(timer);
      });
  });
}

/**
 * Heartbeat + per-attempt deadline. Retries retryable failures up to maxAttempts, then exit ≠ 0.
 */
export async function runBatchWithGuards<T>(
  options: RunBatchWithGuardsOptions,
  fn: () => Promise<T>,
): Promise<T> {
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const log = options.log;
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt += 1) {
    const heartbeat = createBatchHeartbeat(options.heartbeatCtx, {
      intervalMs: options.heartbeatMs,
      log,
      now: options.now,
      setIntervalFn: options.setIntervalFn,
      clearIntervalFn: options.clearIntervalFn,
    });

    try {
      return await runWithDeadline(options.deadlineMs, fn, options);
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      log(
        JSON.stringify({
          kind: BATCH_DEADLINE_LOG_PREFIX,
          attempt,
          maxAttempts: options.maxAttempts,
          endpoint: options.heartbeatCtx.endpoint,
          lane: options.heartbeatCtx.lane,
          batchNo: options.heartbeatCtx.batchNo,
          error: message,
        }),
      );
      if (attempt >= options.maxAttempts) {
        log(
          `${BATCH_DEADLINE_LOG_PREFIX}: ingen flere forsøk (${options.maxAttempts}) — avslutter med kode 3 for restart`,
        );
        exit(3);
      }
    } finally {
      heartbeat.stop();
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}