import assert from 'node:assert/strict';
import {
  buildVoteringAuthoritativeCorpus,
  validatePublicEventSubjectInBody,
  validatePublishedTextAgainstAuthority,
} from '@/lib/blog/post-update-authoritative';

const corpus = buildVoteringAuthoritativeCorpus({
  sakId: '103102',
  votering: {
    votering_id: 88441,
    antall_for: 45,
    antall_mot: 32,
    votering_tema: 'Innstilling fra komiteen',
    votering_tid: '/Date(1766188800000)/',
  },
});

const body =
  'Prop. 10 L (2026–2027): Stortinget vedtok 2026-12-20 med 45 stemmer for og 32 mot, i tråd med komitéens innstilling.';

const ok = validatePublishedTextAgainstAuthority({
  bodyMarkdown: body,
  userSourceCorpus: `sak 103102 votering 88441 45 32 ${corpus}`,
  authoritativeCorpus: corpus,
  anchors: [
    { token: '103102', requireInPublicText: false },
    { token: '88441', requireInPublicText: false },
  ],
  publicSubject: { documentRefs: ['Prop. 10 L (2026-2027)'], titleTokens: [] },
});
assert.equal(ok.ok, true);

const unrelated = validatePublishedTextAgainstAuthority({
  bodyMarkdown: 'Regjeringen åpnet en helt annen debatt om skatt uten voteringstall.',
  userSourceCorpus: `sak 103102 votering 88441 ${corpus}`,
  authoritativeCorpus: corpus,
  anchors: [
    { token: '103102', requireInPublicText: false },
    { token: '88441', requireInPublicText: false },
  ],
  publicSubject: { documentRefs: ['Prop. 10 L (2026-2027)'], titleTokens: [] },
});
assert.equal(unrelated.ok, false);

const genericWord = validatePublicEventSubjectInBody({
  bodyMarkdown: 'Stortinget vedtok endringer i dag.',
  hints: {
    documentRefs: [],
    titleTokens: ['endringer', 'skatteloven', 'komiteen'],
  },
});
assert.equal(genericWord.ok, false);

const twoWords = validatePublicEventSubjectInBody({
  bodyMarkdown: 'Komiteen behandlet skatteloven og la fram mer konkrete forslag.',
  hints: {
    documentRefs: [],
    titleTokens: ['skatteloven', 'komiteen', 'endringer'],
  },
});
assert.equal(twoWords.ok, true);

console.log('post-update-authoritative.test.ts: ok');