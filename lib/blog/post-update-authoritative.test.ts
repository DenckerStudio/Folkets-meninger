import assert from 'node:assert/strict';
import {
  buildVoteringAuthoritativeCorpus,
  validatePublicEventSubjectInBody,
  validatePublishedTextAgainstAuthority,
} from '@/lib/blog/post-update-authoritative';
import { stripDocumentReferencesForNumberCheck } from '@/lib/blog/post-update-document-ref';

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

const budgetKortvedtak =
  'Rammeområde 16 ble vedtatt med netto sum 102 630 957 000 kroner.';
const budgetCorpus = buildVoteringAuthoritativeCorpus({
  sakId: '200443',
  votering: {
    votering_id: 90001,
    antall_for: 85,
    antall_mot: -1,
    votering_tema: 'Statsbudsjettet',
    votering_tid: '/Date(1766188800000)/',
  },
});
const budgetBody =
  'Prop. 1 S (2026–2027): Rammeområde 16 ble vedtatt med netto sum 102 630 957 000 kroner. 2026-12-20 med 85 stemmer enstemmig.';
const budgetOk = validatePublishedTextAgainstAuthority({
  bodyMarkdown: budgetBody,
  userSourceCorpus: 'sak 200443 votering 90001 Prop. 1 S (2026-2027)',
  authoritativeCorpus: budgetCorpus,
  sakOfficialDecisionCorpus: budgetKortvedtak,
  anchors: [
    { token: '200443', requireInPublicText: false },
    { token: '90001', requireInPublicText: false },
  ],
  publicSubject: { documentRefs: ['Prop. 1 S (2026-2027)'], titleTokens: [] },
});
assert.equal(budgetOk.ok, true);

const budgetOnlyUserCorpus = validatePublishedTextAgainstAuthority({
  bodyMarkdown: budgetBody,
  userSourceCorpus: `sak 200443 votering 90001 ${budgetKortvedtak}`,
  authoritativeCorpus: budgetCorpus,
  anchors: [
    { token: '200443', requireInPublicText: false },
    { token: '90001', requireInPublicText: false },
  ],
  publicSubject: { documentRefs: ['Prop. 1 S (2026-2027)'], titleTokens: [] },
});
assert.equal(budgetOnlyUserCorpus.ok, false);

const commaRefsBody =
  'Prop. 1 S (2026–2027), Innst. 12 S (2026–2027). Vedtatt 2026-12-20 med 45 stemmer for og 32 mot.';
const commaOk = validatePublishedTextAgainstAuthority({
  bodyMarkdown: commaRefsBody,
  userSourceCorpus: `sak 103102 votering 88441 ${corpus}`,
  authoritativeCorpus: corpus,
  anchors: [
    { token: '103102', requireInPublicText: false },
    { token: '88441', requireInPublicText: false },
  ],
  publicSubject: { documentRefs: ['Prop. 1 S (2026-2027)'], titleTokens: [] },
});
assert.equal(commaOk.ok, true);

const stripped = stripDocumentReferencesForNumberCheck(
  'Prop. 1 S (2026-2027), Innst. 12 S (2026-2027).',
);
assert.doesNotMatch(stripped, /Prop\./i);
assert.doesNotMatch(stripped, /Innst\./i);

console.log('post-update-authoritative.test.ts: ok');