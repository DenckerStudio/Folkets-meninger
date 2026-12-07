export const BATCH_HEARTBEAT_LOG_PREFIX = '[backfill-v2] batch-heartbeat';

export const DEFAULT_BATCH_HEARTBEAT_MS = 60_000;

export type BatchHeartbeatContext = {
  endpoint: string;
  lane: string;
  batchNo: number;
  processedTotal: number;
};

export type BatchHeartbeat = {
  stop: () => void;
};

export type CreateBatchHeartbeatOptions = {
  intervalMs: number;
  log: (line: string) => void;
  now?: () => number;
  setIntervalFn?: (handler: () => void, delay?: number) => ReturnType<typeof setInterval>;
  clearIntervalFn?: typeof clearInterval;
};

export function createBatchHeartbeat(
  ctx: BatchHeartbeatContext,
  options: CreateBatchHeartbeatOptions,
): BatchHeartbeat {
  const now = options.now ?? (() => Date.now());
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;

  const logBeat = (): void => {
    options.log(
      JSON.stringify({
        kind: BATCH_HEARTBEAT_LOG_PREFIX,
        at: new Date(now()).toISOString(),
        endpoint: ctx.endpoint,
        lane: ctx.lane,
        batchNo: ctx.batchNo,
        processedTotal: ctx.processedTotal,
      }),
    );
  };

  logBeat();
  const timer = setIntervalFn(logBeat, options.intervalMs);
  if (timer && typeof timer === 'object' && 'unref' in timer) {
    timer.unref();
  }

  return {
    stop: () => {
      if (timer !== null) {
        clearIntervalFn(timer);
      }
    },
  };
}