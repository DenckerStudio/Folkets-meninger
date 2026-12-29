import assert from 'node:assert/strict';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

const base = {
  channel: 'bluesky' as const,
  bodyText:
    'MDG foreslår forbud mot fossilreklame. Komiteen tilrår at forslaget ikke vedtas. Behandling 7. januar 2027.',
  linkUrl: 'https://lenke.folkets-meninger.no/abc',
  hashtags: ['#FolketsMeninger'],
  generationFingerprint: 'sak:200431:soon:2027-01-07:bluesky',
};

assert.equal(runSomeQualityGates(base).ok, true);

const empty = runSomeQualityGates({ ...base, bodyText: '' });
assert.equal(empty.ok, false);

const internal = runSomeQualityGates({
  ...base,
  bodyText: 'Innsikt fra trafikk på Endringer i straffegjennomføringsloven.',
});
assert.equal(internal.ok, false);

const mismatch = runSomeQualityGates({
  ...base,
  channel: 'x',
  generationFingerprint: 'sak:200431:soon:2027-01-07:bluesky',
});
assert.equal(mismatch.ok, false);

console.log('lib/admin/publishing-studio/some-motor/quality-gates.test.ts: ok');