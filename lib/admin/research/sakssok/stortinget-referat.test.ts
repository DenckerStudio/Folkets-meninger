import assert from 'node:assert/strict';
import {
  extractStortingetReferatDebateText,
  isStortingetReferatPublication,
} from '@/lib/admin/research/sakssok/stortinget-referat';

const url =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2026-2027/refs-202627-2025-12-15/';

assert.equal(isStortingetReferatPublication(url), true);

const agenda = 'Representantforslag fra X om Y. '.repeat(2_000);
const text =
  agenda +
  '\nTaler:\nMarian Hussein (SV) [ 10:01:24 ]: Jeg er imot at elbilister slipper bompenger helt.\nAnna Ask (Ap) [ 10:05:12 ]: Vi må ha bompenger for å finansiere kollektivsatsingen.\n';

const { text: debate, hasDebate } = extractStortingetReferatDebateText(text);
assert.equal(hasDebate, true);
assert.ok(debate.includes('Marian Hussein'));
assert.equal(debate.includes('Representantforslag fra X om Y'), false);

const roleLead =
  'Debatt:\nPeter Frølich (H) [ 10:04:12 ] (komiteens leder): Komiteen tilrår at forslaget ikke vedtas.\n';
const roleDebate = extractStortingetReferatDebateText(roleLead);
assert.equal(roleDebate.hasDebate, true);
assert.ok(roleDebate.text.includes('Peter Frølich'));
assert.ok(roleDebate.text.includes('komiteens leder'));

console.log('lib/admin/research/sakssok/stortinget-referat.test.ts: ok');