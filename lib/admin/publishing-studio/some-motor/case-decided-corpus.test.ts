import assert from 'node:assert/strict';
import {
  postTextUsesPresentProposalAboutDecidedCase,
  sourceCorpusIndicatesDecidedCase,
  draftIndicatesDecidedCase,
} from '@/lib/admin/publishing-studio/some-motor/case-decided';

const decidedCorpus = `
Stortinget gjennomførte votering 10. november 2026. Forslaget ble vedtatt med 72 stemmer for og 29 mot.
`;

assert.equal(sourceCorpusIndicatesDecidedCase(decidedCorpus, new Date('2026-12-01')), true);

const decided = draftIndicatesDecidedCase({
  sourceCorpus: decidedCorpus,
  bodyText: 'FrP foreslår en tydelig integreringskontrakt.',
  now: new Date('2026-12-01'),
});
assert.equal(decided, true);
assert.equal(
  postTextUsesPresentProposalAboutDecidedCase('FrP foreslår en tydelig integreringskontrakt.', decided),
  true,
);
assert.equal(
  postTextUsesPresentProposalAboutDecidedCase(
    'Høyre-representantene har fremmet forslag om nye tollgrenser.',
    decided,
  ),
  true,
);
assert.equal(
  postTextUsesPresentProposalAboutDecidedCase(
    'Stortinget vedtok forslaget med 72 stemmer for 10. november 2026.',
    decided,
  ),
  false,
);
assert.equal(
  postTextUsesPresentProposalAboutDecidedCase(
    'Regjeringen har fremmet et forslag om endring i tollreglene.',
    decided,
    {
      combinedThreadText:
        'Regjeringen har fremmet et forslag om endring i tollreglene. Stortinget vedtok endringene den 10. desember 2026 med 72 stemmer for og 29 stemmer mot.',
    },
  ),
  false,
);

const committeeFuture = `
Komiteen tilrår at forslaget ikke vedtas. Behandling i Stortinget er planlagt 7. januar 2027. Saken er ikke ferdigbehandlet.
`;
assert.equal(sourceCorpusIndicatesDecidedCase(committeeFuture, new Date('2026-12-01')), false);
assert.equal(
  draftIndicatesDecidedCase({
    sourceCorpus: committeeFuture,
    bodyText: 'Ap foreslår endring i lov om helsepersonell.',
    threadParts: [{ bodyText: 'Ap foreslår endring i lov om helsepersonell.' }],
    now: new Date('2026-12-01'),
  }),
  false,
);

console.log('lib/admin/publishing-studio/some-motor/case-decided-corpus.test.ts: ok');