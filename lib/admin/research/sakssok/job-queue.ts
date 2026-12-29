const STALE_RUNNING_MS = 2 * 3_600_000;

let chain: Promise<void> = Promise.resolve();
let activeDossierId: string | null = null;

export function getActiveSakssokDossierId(): string | null {
  return activeDossierId;
}

export function enqueueSakssokJob(
  dossierId: string,
  runner: (id: string) => Promise<void>,
): void {
  chain = chain.then(async () => {
    activeDossierId = dossierId;
    try {
      await runner(dossierId);
    } finally {
      if (activeDossierId === dossierId) activeDossierId = null;
    }
  });
}

export function isSakssokJobRunning(dossierId: string): boolean {
  return activeDossierId === dossierId;
}

export function staleRunningCutoffIso(nowMs: number = Date.now()): string {
  return new Date(nowMs - STALE_RUNNING_MS).toISOString();
}