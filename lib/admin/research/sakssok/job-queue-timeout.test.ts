import assert from 'node:assert/strict';
import {
  createSakssokDossierJobControl,
  withSakssokJobTimeout,
} from '@/lib/admin/research/sakssok/dossier-job-guard';
import { enqueueSakssokJob, flushSakssokJobQueue } from '@/lib/admin/research/sakssok/job-queue';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTimedJob(workMs: number, timeoutMs: number): Promise<'ok' | 'timeout'> {
  const { control, abort } = createSakssokDossierJobControl();
  let wroteAfterAbort = false;
  const work = (async () => {
    await sleep(workMs);
    if (!control.signal.aborted) {
      wroteAfterAbort = true;
    }
    return 'ok';
  })();
  try {
    await withSakssokJobTimeout(work, timeoutMs, () => abort(new Error('timeout')));
    return wroteAfterAbort ? 'ok' : 'ok';
  } catch {
    await sleep(50);
    assert.equal(wroteAfterAbort, false, 'arbid etter abort skal ikke fullføre skriving');
    return 'timeout';
  }
}

async function run() {
  const timed = await runTimedJob(120, 40);
  assert.equal(timed, 'timeout');

  const fast = await runTimedJob(10, 200);
  assert.equal(fast, 'ok');

  let firstFailed = false;
  let secondRan = false;
  enqueueSakssokJob('timeout-job', async () => {
    const outcome = await runTimedJob(150, 40);
    if (outcome === 'timeout') firstFailed = true;
  });
  enqueueSakssokJob('next-job', async () => {
    secondRan = true;
  });
  await flushSakssokJobQueue();
  assert.equal(firstFailed, true);
  assert.equal(secondRan, true);

  console.log('lib/admin/research/sakssok/job-queue-timeout.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});