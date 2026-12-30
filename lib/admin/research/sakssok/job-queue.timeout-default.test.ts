import assert from 'node:assert/strict';
import { resolveSakssokDossierJobTimeoutMs, staleRunningCutoffIso } from '@/lib/admin/research/sakssok/job-queue';

const prev = process.env.SAKSSOK_JOB_TIMEOUT_MS;
delete process.env.SAKSSOK_JOB_TIMEOUT_MS;
assert.equal(resolveSakssokDossierJobTimeoutMs(), 45 * 60_000);
if (prev !== undefined) process.env.SAKSSOK_JOB_TIMEOUT_MS = prev;

const cutoff = new Date(staleRunningCutoffIso()).getTime();
assert.ok(Date.now() - cutoff >= 59 * 60_000);

console.log('job-queue.timeout-default.test.ts: ok');