type SomeMotorRunLockState = {
  running: boolean;
  startedAt: string | null;
};

const globalForLock = globalThis as typeof globalThis & {
  __fmSomeMotorRunLock?: SomeMotorRunLockState;
};

function lockState(): SomeMotorRunLockState {
  if (!globalForLock.__fmSomeMotorRunLock) {
    globalForLock.__fmSomeMotorRunLock = { running: false, startedAt: null };
  }
  return globalForLock.__fmSomeMotorRunLock;
}

export function someMotorRunLockStatus(): { running: boolean; startedAt: string | null } {
  const state = lockState();
  return { running: state.running, startedAt: state.startedAt };
}

/**
 * Hindrer parallelle motorkjøringer i samme Node-prosess (n8n-retry / overlappende cron).
 * Returnerer false når en kjøring allerede er aktiv.
 */
export function tryAcquireSomeMotorRunLock(): boolean {
  const state = lockState();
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