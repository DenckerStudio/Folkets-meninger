import assert from 'node:assert/strict';
import { textContainsRedaksjonsmerknad } from '@/lib/admin/publishing-studio/some-motor/redaksjonsmerknad';
import { isSomeQualityGatePassed } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

const part0 =
  'MDG foreslår forbud mot fossilreklame. Komiteen tilrår at forslaget ikke vedtas. Behandling 7. januar 2027.';
const part1 =
  'Ap-representanter foreslår merking av fossilreklame som alternativ til MDGs forbud, før Stortinget behandler saken 7. januar 2027.';

const base = {
  channel: 'bluesky' as const,
  bodyText: part0,
  threadParts: [
    { partIndex: 0, bodyText: part0 },
    { partIndex: 1, bodyText: part1 },
  ],
  linkUrl: 'https://www.folkets-meninger.no/dashboard/sak/200431',
  hashtags: ['#FolketsMeninger'],
  generationFingerprint: 'sak:200431:soon:2027-01-07:bluesky',
  linkReachable: true,
};

assert.equal(runSomeQualityGates(base).ok, true);
assert.equal(textContainsRedaksjonsmerknad('REDAKSJONSMERKNAD: slett hele denne blokken'), true);

const merknad = runSomeQualityGates({
  ...base,
  threadParts: [
    { partIndex: 0, bodyText: 'REDAKSJONSMERKNAD — slett hele denne blokken før publisering.' },
    { partIndex: 1, bodyText: part1 },
  ],
  bodyText: 'REDAKSJONSMERKNAD — slett hele denne blokken før publisering.',
});
assert.equal(merknad.ok, false);

const empty = runSomeQualityGates({ ...base, bodyText: '', threadParts: [] });
assert.equal(empty.ok, false);

const singlePart = runSomeQualityGates({
  ...base,
  threadParts: [{ partIndex: 0, bodyText: part0 }],
});
assert.equal(singlePart.ok, false);

const internal = runSomeQualityGates({
  ...base,
  threadParts: [
    {
      partIndex: 0,
      bodyText: 'Innsikt fra trafikk på Endringer i straffegjennomføringsloven.',
    },
    { partIndex: 1, bodyText: part1 },
  ],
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
  threadParts: [
    { partIndex: 0, bodyText: 'Komiteen har frist i januar 2027 for innspill.' },
    { partIndex: 1, bodyText: part1 },
  ],
});
assert.equal(inexactFrist.ok, false);

const naavaerende = runSomeQualityGates({
  ...base,
  threadParts: [
    { partIndex: 0, bodyText: 'På nåværende tidspunkt behandles saken i komiteen.' },
    { partIndex: 1, bodyText: part1 },
  ],
});
assert.equal(naavaerende.ok, false);

const repeatThread = runSomeQualityGates({
  ...base,
  threadParts: [
    { partIndex: 0, bodyText: part0 },
    { partIndex: 1, bodyText: part0 },
  ],
  sourceCorpus:
    'MDG foreslår forbud mot fossilreklame. Komiteen tilrår at forslaget ikke vedtas. Behandling 7. januar 2027.',
});
assert.equal(repeatThread.ok, false);

const decidedCorpus =
  'Stortinget gjennomførte votering 10. november 2026. Forslaget ble vedtatt med 72 stemmer for og 29 mot.';
const decidedNoOutcome = runSomeQualityGates({
  ...base,
  sourceCorpus: decidedCorpus,
  generationFingerprint: 'sak:200431:vote:2026-11-10:bluesky',
  threadParts: [
    {
      partIndex: 0,
      bodyText: 'Regjeringen har fremmet endringer i tollreglene for netthandel.',
    },
    {
      partIndex: 1,
      bodyText: 'Endringene gjelder import fra utenlandske nettbutikker og tollgrenser.',
    },
  ],
  bodyText: 'Regjeringen har fremmet endringer i tollreglene for netthandel.',
});
assert.equal(decidedNoOutcome.ok, false);

const recentDecidedCorpus =
  'Stortinget gjennomførte votering 20. desember 2026. Forslaget ble vedtatt med 72 stemmer for og 29 mot.';
const decidedWithOutcomeInLaterPart = runSomeQualityGates({
  ...base,
  channel: 'x',
  linkUrl: 'https://www.folkets-meninger.no/blogg/vedtak',
  sourceCorpus: recentDecidedCorpus,
  generationFingerprint: 'sak:200431:vote:2026-12-20:x',
  threadParts: [
    {
      partIndex: 0,
      bodyText: 'Regjeringen har fremmet et forslag om endring i tollreglene for netthandel.',
    },
    {
      partIndex: 1,
      bodyText:
        'Stortinget vedtok endringene den 20. desember 2026 med 72 stemmer for og 29 stemmer mot.',
    },
  ],
  bodyText: 'Regjeringen har fremmet et forslag om endring i tollreglene for netthandel.',
});
assert.equal(decidedWithOutcomeInLaterPart.ok, true);

const staleDecidedVote = runSomeQualityGates({
  ...base,
  channel: 'x',
  sourceCorpus:
    'Stortinget gjennomførte votering 10. november 2026. Forslaget ble vedtatt med 72 stemmer for og 29 mot.',
  generationFingerprint: 'sak:200431:vote:2026-11-10:x',
  threadParts: [
    {
      partIndex: 0,
      bodyText: 'Regjeringen har fremmet et forslag om endring i tollreglene for netthandel.',
    },
    {
      partIndex: 1,
      bodyText:
        'Stortinget vedtok endringene den 10. november 2026 med 72 stemmer for og 29 stemmer mot.',
    },
  ],
  bodyText: 'Regjeringen har fremmet et forslag om endring i tollreglene for netthandel.',
});
assert.equal(staleDecidedVote.ok, false);

const expiredFristPart = runSomeQualityGates({
  ...base,
  threadParts: [
    { partIndex: 0, bodyText: part0 },
    {
      partIndex: 1,
      bodyText: 'Skriftlige innspill sendes med høringsfrist 13. januar 2026.',
    },
  ],
});
assert.equal(expiredFristPart.ok, false);

console.log('lib/admin/publishing-studio/some-motor/quality-gates.test.ts: ok');