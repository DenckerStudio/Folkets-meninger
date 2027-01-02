import assert from 'node:assert/strict';
import {
  extractIkraftDateBoundToPhrase,
  extractVerbatimLeadSentence,
  firstSentenceSafe,
  splitSentences,
} from '@/lib/admin/hurtigspor/date-extract';

const handelsskikk =
  'Stortinget vedtok endringene 14. desember 2026. Endringene trer i kraft 1. mai 2027.';
const bound = extractIkraftDateBoundToPhrase(handelsskikk);
assert.equal(bound.ok, true);
if (bound.ok) assert.match(bound.dateText, /mai 2027/i);

const bevapning = '1.januar 2027 lovfestes ordningen om generell bevæpning av politiet.';
const b2 = extractIkraftDateBoundToPhrase(bevapning);
assert.equal(b2.ok, true);

const mv = 'Dette gjelder bl.a. politiet mv. neste setning.';
const sentences = splitSentences(mv);
assert.equal(sentences.length, 1);

const dateSentence =
  'Regjeringen orienterer om saken. 1.januar 2027 lovfestes ordningen om generell bevæpning.';
assert.equal(firstSentenceSafe(dateSentence).includes('1.januar'), false);

const leadSource =
  'Etter forslag lovfestes nå ordningen fra nyttår. 1.januar 2027 lovfestes ordningen om generell bevæpning av politiet.';
assert.match(
  extractVerbatimLeadSentence(leadSource, 'lov_ikrafttredelse') ?? '',
  /1\.?\s*januar\s+2027.*lovfestes/i,
);

assert.equal(extractVerbatimLeadSentence('229/2026 ble vedtatt i dag.', 'lov_vedtatt'), null);

const nrSentence = 'Endringen gjelder pkt. 3 i forskriften. Neste avsnitt her.';
assert.equal(splitSentences(nrSentence).length, 2);

console.log('lib/admin/hurtigspor/date-extract.test.ts: ok');