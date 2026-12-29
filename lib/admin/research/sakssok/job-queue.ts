const STALE_RUNNING_MS = 30 * 60_000;
const DEFAULT_DOSSIER_JOB_TIMEOUT_MS = 25 * 60_000;

export function resolveSakssokDossierJobTimeoutMs(): number {
  const raw = process.env.SAKSSOK_JOB_TIMEOUT_MS;
  const fromEnv = raw ? Number(raw) : Number.NaN;
  if (Number.isFinite(fromEnv) && fromEnv > 60_000) {
    return Math.min(fromEnv, STALE_RUNNING_MS);
  }
  return DEFAULT_DOSSIER_JOB_TIMEOUT_MS;
}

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