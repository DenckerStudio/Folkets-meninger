import assert from 'node:assert/strict';
import { createBatchHeartbeat, BATCH_HEARTBEAT_LOG_PREFIX } from './batch-heartbeat';
import { runBatchWithGuards } from './batch-runner';
import {
  BATCH_IN_FLIGHT_WATCHDOG_LOG_PREFIX,
  createWorkerWatchdogRegistry,
} from './progress-watchdog';
import {
  BACKGROUND_BATCH_IN_FLIGHT_LOG_PREFIX,
  createBackgroundProgressWatchdog,
} from './background-progress-watchdog';

function testInFlightBatchTriggersWorkerWatchdog(): void {
  let now = 0;
  const logs: string[] = [];
  let exitCode: number | null = null;
  const calls: Array<() => void> = [];

  const registry = createWorkerWatchdogRegistry({
    timeoutMs: 9_999_999,
    batchInFlightMs: 500,
    now: () => now,
    setIntervalFn: (fn) => {
      calls.push(fn);
      return { unref: () => {} } as NodeJS.Timeout;
    },
    clearIntervalFn: () => {},
    pollMs: 50,
    log: (line) => logs.push(line),
    exit: (code) => {
      exitCode = code;
      throw new Error('exit');
    },
  });

  const worker = registry.registerWorker('server');
  registry.start();
  worker.markBatchStarted();
  now = 600;

  assert.throws(() => calls[0]!(), /exit/);
  assert.equal(exitCode, 2);
  assert.ok(logs.some((line) => line.includes(BATCH_IN_FLIGHT_WATCHDOG_LOG_PREFIX)));
}

function testCompletedBatchResetsStallClock(): void {
  let now = 0;
  let exitCode: number | null = null;
  const calls: Array<() => void> = [];

  const registry = createWorkerWatchdogRegistry({
    timeoutMs: 600,
    batchInFlightMs: 50_000,
    now: () => now,
    setIntervalFn: (fn) => {
      calls.push(fn);
      return { unref: () => {} } as NodeJS.Timeout;
    },
    clearIntervalFn: () => {},
    pollMs: 50,
    exit: (code) => {
      exitCode = code;
      throw new Error('exit');
    },
  });

  const worker = registry.registerWorker('server');
  registry.start();
  now = 400;
  worker.markBatchCompleted();
  now = 700;
  calls[0]!();
  assert.equal(exitCode, null);
}

function testHeartbeatWhileBatchHangs(): void {
  let now = 0;
  const logs: string[] = [];
  const intervalCalls: Array<() => void> = [];

  const heartbeat = createBatchHeartbeat(
    {
      endpoint: 'pc',
      lane: 'background',
      batchNo: 3,
      processedTotal: 12,
    },
    {
      intervalMs: 1000,
      log: (line) => logs.push(line),
      now: () => now,
      setIntervalFn: (fn) => {
        intervalCalls.push(fn);
        return { unref: () => {} } as NodeJS.Timeout;
      },
      clearIntervalFn: () => {},
    },
  );

  now = 1000;
  intervalCalls[0]!();
  now = 2000;
  intervalCalls[0]!();
  heartbeat.stop();

  assert.equal(logs.length, 3);
  assert.ok(logs.every((line) => line.includes(BATCH_HEARTBEAT_LOG_PREFIX)));
  assert.ok(logs.every((line) => line.includes('"batchNo":3')));
}

async function testBatchDeadlineRetriesThenExits(): Promise<void> {
  const logs: string[] = [];
  let exitCode: number | null = null;
  let attempts = 0;
  await assert.rejects(
    runBatchWithGuards(
      {
        deadlineMs: 50,
        heartbeatMs: 10_000,
        maxAttempts: 2,
        log: (line) => logs.push(line),
        setTimeoutFn: ((fn: () => void, ms?: number) => {
          assert.equal(ms, 50);
          queueMicrotask(() => fn());
          return 1 as unknown as ReturnType<typeof setTimeout>;
        }) as typeof setTimeout,
        clearTimeoutFn: () => {},
        setIntervalFn: () => ({ unref: () => {} }) as NodeJS.Timeout,
        clearIntervalFn: () => {},
        exit: (code) => {
          exitCode = code;
          throw new Error('exit');
        },
        heartbeatCtx: {
          endpoint: 'pc',
          lane: 'background',
          batchNo: 1,
          processedTotal: 0,
        },
      },
      () => {
        attempts += 1;
        return new Promise<string>(() => {});
      },
    ),
    /exit/,
  );

  assert.equal(attempts, 2);
  assert.equal(exitCode, 3);
}

function testBackgroundInFlightWithoutSaveStalls(): void {
  let now = 0;
  const logs: string[] = [];
  let exitCode: number | null = null;
  const calls: Array<() => void> = [];

  const watchdog = createBackgroundProgressWatchdog({
    timeoutMs: 100_000,
    tier0StarvationMs: 9_999_999,
    now: () => now,
    setIntervalFn: (fn) => {
      calls.push(fn);
      return { unref: () => {} } as NodeJS.Timeout;
    },
    clearIntervalFn: () => {},
    pollMs: 5_000,
    log: (line) => logs.push(line),
    exit: (code) => {
      exitCode = code;
      throw new Error('exit');
    },
  });

  watchdog.start();
  watchdog.setTier0Pending(false);
  watchdog.touchBackgroundSave();
  watchdog.noteBackgroundBatchStarted();
  now = 150_000;

  assert.throws(() => calls[0]!(), /exit/);
  assert.equal(exitCode, 2);
  assert.ok(logs.some((line) => line.includes(BACKGROUND_BATCH_IN_FLIGHT_LOG_PREFIX)));
}

async function main(): Promise<void> {
  testInFlightBatchTriggersWorkerWatchdog();
  testCompletedBatchResetsStallClock();
  testHeartbeatWhileBatchHangs();
  await testBatchDeadlineRetriesThenExits();
  testBackgroundInFlightWithoutSaveStalls();
  console.log('lib/backfill-embedding-v2/batch-stall-heartbeat.test.ts: ok');
}

void main();