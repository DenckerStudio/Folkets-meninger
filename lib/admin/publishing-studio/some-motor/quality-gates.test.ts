import assert from 'node:assert/strict';
import { textContainsRedaksjonsmerknad } from '@/lib/admin/publishing-studio/some-motor/redaksjonsmerknad';
import { isSomeQualityGatePassed } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

const base = {
  channel: 'bluesky' as const,
  bodyText:
    'MDG foreslår forbud mot fossilreklame. Komiteen tilrår at forslaget ikke vedtas. Behandling 7. januar 2027.',
  linkUrl: 'https://www.folkets-meninger.no/dashboard/sak/200431',
  hashtags: ['#FolketsMeninger'],
  generationFingerprint: 'sak:200431:soon:2027-01-07:bluesky',
  linkReachable: true,
};

assert.equal(runSomeQualityGates(base).ok, true);
assert.equal(textContainsRedaksjonsmerknad('REDAKSJONSMERKNAD: slett hele denne blokken'), true);

const merknad = runSomeQualityGates({
  ...base,
  bodyText: 'REDAKSJONSMERKNAD — slett hele denne blokken før publisering.',
});
assert.equal(merknad.ok, false);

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

assert.equal(isSomeQualityGatePassed({}), false);
assert.equal(isSomeQualityGatePassed({ ok: true, reasons: [] }), true);

const unverifiedLink = runSomeQualityGates({ ...base, linkReachable: null });
assert.equal(unverifiedLink.ok, false);

const inexactFrist = runSomeQualityGates({
  ...base,
  bodyText: 'Komiteen har frist i januar 2027 for innspill.',
});
assert.equal(inexactFrist.ok, false);

const repeatThread = runSomeQualityGates({
  ...base,
  threadParts: [
    { partIndex: 0, bodyText: base.bodyText },
    { partIndex: 1, bodyText: base.bodyText },
  ],
  sourceCorpus:
    'MDG foreslår forbud mot fossilreklame. Komiteen tilrår at forslaget ikke vedtas. Behandling 7. januar 2027.',
});
assert.equal(repeatThread.ok, false);

console.log('lib/admin/publishing-studio/some-motor/quality-gates.test.ts: ok');