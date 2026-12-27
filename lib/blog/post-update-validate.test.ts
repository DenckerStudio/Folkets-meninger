import assert from 'node:assert/strict';
import { validateBlogPostUpdateForAutoPublish } from '@/lib/blog/post-update-validate';

const corpus =
  'Komitéen behandlet saken 2026-12-20. Flertallet var 45 mot 32. Jonas Gahr Støre deltok. Kilde: https://www.stortinget.no/sak/103102';

const evidence = {
  kind: 'stortinget_sak' as const,
  certainty: 'certain' as const,
  postSlug: 'test',
  matchedSakIds: ['103102'],
  matchedHoringIds: [],
  matchedSourceEvent: null,
  notes: [],
};

const validBody =
  'Stortinget behandlet saken på nytt 2026-12-20. Regjeringen la fram et tilleggsnotat med 45 stemmer for forslaget, ifølge stortingets dokument. [Kilde](https://www.stortinget.no/sak/103102) beskriver voteringen i detalj med tall fra møtet og referanse til komitéens behandling.';

const ok = validateBlogPostUpdateForAutoPublish({
  bodyMarkdown: validBody,
  updateDate: '2026-12-20',
  sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/sak/103102' }],
  sourceCorpus: corpus,
  matchEvidence: evidence,
});
assert.equal(ok.ok, true);

const relative = validateBlogPostUpdateForAutoPublish({
  bodyMarkdown: 'I går skjedde det noe viktig i komiteen med mange stemmer 45 og dokument Prop. 1.',
  updateDate: '2026-12-20',
  sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/sak/103102' }],
  sourceCorpus: corpus,
  matchEvidence: evidence,
});
assert.equal(relative.ok, false);

console.log('post-update-validate.test.ts: ok');