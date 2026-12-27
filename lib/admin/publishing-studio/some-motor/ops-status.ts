import { listMissingSomeMotorOptionalEnvKeyNames } from '@/lib/admin/publishing-studio/some-motor/env-deps';
import { someMotorRunLockStatus } from '@/lib/admin/publishing-studio/some-motor/run-lock';

export function buildSomeMotorOpsStatusBody(): Record<string, unknown> {
  const lock = someMotorRunLockStatus();
  const last = lock.lastResult;
  return {
    ok: true,
    lock: {
      running: lock.running,
      startedAt: lock.startedAt,
      lastCompletedAt: lock.lastCompletedAt,
      lastError: lock.lastError,
    },
    lastRun: last
      ? {
          dryRun: last.dryRun === true,
          candidateCount: last.candidateCount ?? null,
          createdCount: last.created.length,
          skippedCount: last.skipped.length,
          previews: last.previews ?? null,
          created: last.created,
          skipped: last.skipped,
        }
      : null,
    missingOptionalEnv: listMissingSomeMotorOptionalEnvKeyNames(),
  };
}