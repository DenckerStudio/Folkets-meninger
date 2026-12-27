import type { SomeMotorRunResult } from '@/lib/admin/publishing-studio/some-motor/types';

type SomeMotorRunLockState = {
  running: boolean;
  startedAt: string | null;
  lastResult: SomeMotorRunResult | null;
  lastCompletedAt: string | null;
  lastError: string | null;
};

const DEFAULT_LOCK_MAX_MS = 2 * 60 * 60 * 1000;

const globalForLock = globalThis as typeof globalThis & {
  __fmSomeMotorRunLock?: SomeMotorRunLockState;
};

function lockState(): SomeMotorRunLockState {
  if (!globalForLock.__fmSomeMotorRunLock) {
    globalForLock.__fmSomeMotorRunLock = {
      running: false,
      startedAt: null,
      lastResult: null,
      lastCompletedAt: null,
      lastError: null,
    };
  }
  return globalForLock.__fmSomeMotorRunLock;
}

function readLockMaxMs(): number {
  const raw = process.env.PUBLISHING_SOME_MOTOR_RUN_LOCK_MAX_MS?.trim();
  if (!raw) return DEFAULT_LOCK_MAX_MS;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_LOCK_MAX_MS;
}

function isLockStale(startedAt: string, maxMs: number): boolean {
  const startedMs = Date.parse(startedAt);
  if (!Number.isFinite(startedMs)) return true;
  return Date.now() - startedMs > maxMs;
}

export function someMotorRunLockStatus(): {
  running: boolean;
  startedAt: string | null;
  lastCompletedAt: string | null;
  lastError: string | null;
  lastResult: SomeMotorRunResult | null;
  staleReleased?: boolean;
} {
  const state = lockState();
  return {
    running: state.running,
    startedAt: state.startedAt,
    lastCompletedAt: state.lastCompletedAt,
    lastError: state.lastError,
    lastResult: state.lastResult,
  };
}

export function recordSomeMotorRunSuccess(result: SomeMotorRunResult): void {
  const state = lockState();
  state.lastResult = result;
  state.lastCompletedAt = new Date().toISOString();
  state.lastError = null;
}

export function recordSomeMotorRunFailure(message: string): void {
  const state = lockState();
  state.lastError = message;
  state.lastCompletedAt = new Date().toISOString();
}

/**
 * Hindrer parallelle motorkjøringer i samme Node-prosess (n8n-retry / overlappende cron).
 * Returnerer false når en kjøring allerede er aktiv (med mindre låsen er utløpt).
 */
export function tryAcquireSomeMotorRunLock(): boolean {
  const state = lockState();
  const maxMs = readLockMaxMs();
  if (state.running && state.startedAt && isLockStale(state.startedAt, maxMs)) {
    console.warn(
      '[some-motor] stale run lock released',
      JSON.stringify({ startedAt: state.startedAt, maxMs }),
    );
    state.running = false;
    state.startedAt = null;
  }
  if (state.running) return false;
  state.running = true;
  state.startedAt = new Date().toISOString();
  return true;
}

export function releaseSomeMotorRunLock(): void {
  const state = lockState();
  state.running = false;
  state.startedAt = null;
}

/** Kun for enhetstester */
export function seedSomeMotorRunLockForTests(startedAt: string): void {
  const state = lockState();
  state.running = true;
  state.startedAt = startedAt;
}