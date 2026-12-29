import assert from 'node:assert/strict';
import { enqueueSakssokJob, getActiveSakssokDossierId } from '@/lib/admin/research/sakssok/job-queue';
import { shouldSkipDossierJobBecauseActive } from '@/lib/admin/research/sakssok/service';

assert.equal(
  shouldSkipDossierJobBecauseActive('running', 'dossier-a'),
  false,
  'orphan running job should not be skipped when no worker is active',
);

void (async () => {
  let ran = false;
  enqueueSakssokJob('dossier-a', async () => {
    ran = true;
    assert.equal(
      shouldSkipDossierJobBecauseActive('running', 'dossier-a'),
      true,
      'active worker should skip duplicate start',
    );
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(ran, true);
  assert.equal(getActiveSakssokDossierId(), null);
  console.log('service-recovery.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});