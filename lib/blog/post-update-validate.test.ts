import assert from 'node:assert/strict';
import { validateBlogPostUpdateForAutoPublish } from '@/lib/blog/post-update-validate';

const corpus =
  'Komitéen behandlet saken 2026-12-20. Flertallet var 45 mot 32. Jonas Gahr Støre deltok. Kilde: https://www.stortinget.no/sak/103102';

const eventReference = {
  provider: 'stortinget' as const,
  kind: 'sak' as const,
  sak_id: '103102',
};

const eventVerifyEvidence = {
  provider: 'stortinget',
  kind: 'sak',
  matched: { sak_id: '103102' },
  notes: ['test'],
  eventOccurredAt: '2026-12-20T10:00:00.000Z',
  eventDateOslo: '2026-12-20',
  authoritativeCorpus: corpus,
};

const validBody =
  'Stortinget behandlet saken på nytt 2026-12-20. Regjeringen la fram et tilleggsnotat med 45 stemmer for forslaget, ifølge stortingets dokument. [Kilde](https://www.stortinget.no/sak/103102) beskriver voteringen i detalj med tall fra møtet og referanse til komitéens behandling.';

const baseInput = {
  bodyMarkdown: validBody,
  updateDate: '2026-12-20',
  postPublishedAt: '2026-10-01T08:00:00.000Z',
  sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/sak/103102' }],
  sourceCorpus: corpus,
  eventReference,
  eventVerifyEvidence,
  eventOccurredAt: null,
  voteVerification: null,
  missingCounterpart: 'Motpartens syn var ikke tilgjengelig i offentlige kilder ennå.',
};

const ok = validateBlogPostUpdateForAutoPublish(baseInput);
assert.equal(ok.ok, true);

const relative = validateBlogPostUpdateForAutoPublish({
  ...baseInput,
  bodyMarkdown:
    'I går skjedde det noe viktig i komiteen med mange stemmer 45 og dokument Prop. 1.',
});
assert.equal(relative.ok, false);

const beforePublish = validateBlogPostUpdateForAutoPublish({
  ...baseInput,
  updateDate: '2026-09-01',
});
assert.equal(beforePublish.ok, false);

console.log('post-update-validate.test.ts: ok');