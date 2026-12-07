export const PROGRESS_WATCHDOG_LOG_PREFIX = '[backfill-v2] ingen fremdrift';
export const BATCH_IN_FLIGHT_WATCHDOG_LOG_PREFIX =
  '[backfill-v2] batch henger for lenge';

export const DEFAULT_PROGRESS_WATCHDOG_MS = 600_000;
export const DEFAULT_EMBED_HTTP_TIMEOUT_MS = 60_000;
export const DEFAULT_DB_RPC_TIMEOUT_MS = 30_000;
export const DEFAULT_BATCH_IN_FLIGHT_MS = 300_000;

export type WorkerWatchdogHandle = {
  /** @deprecated Bruk markBatchCompleted — beholdes for scripts/backfill-embedding-v2.ts */
  touch: () => void;
  markBatchStarted: () => void;
  markBatchCompleted: () => void;
  markBatchAborted: () => void;
  pause: () => void;
  resume: () => void;
};

export type WorkerWatchdogRegistry = {
  registerWorker: (endpointName: string) => WorkerWatchdogHandle;
  start: () => void;
  stop: () => void;
};

export type WatchdogSetInterval = (
  handler: () => void,
  delay?: number,
) => ReturnType<typeof setInterval>;

export type CreateWorkerWatchdogRegistryOptions = {
  timeoutMs: number;
  batchInFlightMs?: number;
  now?: () => number;
  setIntervalFn?: WatchdogSetInterval;
  clearIntervalFn?: typeof clearInterval;
  log?: (line: string) => void;
  exit?: (code: number) => never;
  /** How often to evaluate stall (default 30s). */
  pollMs?: number;
};

type WorkerWatchdogState = {
  endpointName: string;
  lastBatchCompletedMs: number;
  batchInFlight: boolean;
  batchStartedMs: number;
  paused: boolean;
};

export function createWorkerWatchdogRegistry(
  options: CreateWorkerWatchdogRegistryOptions,
): WorkerWatchdogRegistry {
  const now = options.now ?? (() => Date.now());
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;
  const log = options.log ?? ((line: string) => console.error(line));
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const pollMs = options.pollMs ?? 30_000;
  const batchInFlightMs = options.batchInFlightMs ?? DEFAULT_BATCH_IN_FLIGHT_MS;

  const workers: WorkerWatchdogState[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let started = false;

  const registerWorker = (endpointName: string): WorkerWatchdogHandle => {
    const state: WorkerWatchdogState = {
      endpointName,
      lastBatchCompletedMs: now(),
      batchInFlight: false,
      batchStartedMs: 0,
      paused: false,
    };
    workers.push(state);

    const markBatchCompleted = (): void => {
      state.batchInFlight = false;
      state.lastBatchCompletedMs = now();
    };

    return {
      touch: markBatchCompleted,
      markBatchStarted: () => {
        state.batchInFlight = true;
        state.batchStartedMs = now();
      },
      markBatchCompleted,
      markBatchAborted: () => {
        state.batchInFlight = false;
      },
      pause: () => {
        state.paused = true;
      },
      resume: () => {
        state.paused = false;
        state.lastBatchCompletedMs = now();
      },
    };
  };

  const evaluate = (): void => {
    for (const worker of workers) {
      if (worker.paused) {
        continue;
      }
      if (worker.batchInFlight) {
        const inFlightElapsed = now() - worker.batchStartedMs;
        if (inFlightElapsed >= batchInFlightMs) {
          log(
            `${BATCH_IN_FLIGHT_WATCHDOG_LOG_PREFIX} [${worker.endpointName}] på ${Math.round(inFlightElapsed / 1000)}s (grense ${Math.round(batchInFlightMs / 1000)}s) — avslutter med kode 2 for restart`,
          );
          exit(2);
        }
        continue;
      }
      const elapsed = now() - worker.lastBatchCompletedMs;
      if (elapsed >= options.timeoutMs) {
        log(
          `${PROGRESS_WATCHDOG_LOG_PREFIX} [${worker.endpointName}] på ${Math.round(elapsed / 1000)}s (grense ${Math.round(options.timeoutMs / 1000)}s) — avslutter med kode 2 for restart`,
        );
        exit(2);
      }
    }
  };

  const start = (): void => {
    if (started) {
      return;
    }
    started = true;
    const startMs = now();
    for (const worker of workers) {
      worker.lastBatchCompletedMs = startMs;
      worker.batchInFlight = false;
    }
    timer = setIntervalFn(evaluate, pollMs);
    if (timer && typeof timer === 'object' && 'unref' in timer) {
      timer.unref();
    }
  };

  const stop = (): void => {
    if (timer !== null) {
      clearIntervalFn(timer);
      timer = null;
    }
    started = false;
  };

  return { registerWorker, start, stop };
}