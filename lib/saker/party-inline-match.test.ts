import assert from 'node:assert/strict';
import {
  findPartyInlineMatches,
  partyInlineMatchCount,
  segmentPartyInlineText,
} from './party-inline-match';

assert.equal(partyInlineMatchCount('en er spør av'), 0, 'vanlige ord skal ikke treffe');
assert.equal(partyInlineMatchCount('Høyre og Arbeiderpartiet'), 2);
assert.equal(
  findPartyInlineMatches('FrP og SV var enige.').map((m) => m.partyId).sort().join(','),
  'FrP,SV',
);

assert.equal(partyInlineMatchCount('A og H stemte'), 0, 'enkeltbokstaver er utelatt');
assert.equal(partyInlineMatchCount('Ap foreslo endring'), 1);

const spFalse = partyInlineMatchCount('Vi spør regjeringen');
assert.equal(spFalse, 0, 'Sp skal ikke treffe inni spør');

assert.equal(partyInlineMatchCount('Sp og Senterpartiet'), 2);

const claimed = new Set<string>();
const first = segmentPartyInlineText(
  'Høyre og Høyre igjen, og SV.',
  claimed,
);
assert.ok(first.segments.some((s) => s.kind === 'party' && s.partyId === 'H'));
for (const id of first.newlyClaimed) claimed.add(id);

const second = segmentPartyInlineText(
  'Høyre og Høyre igjen, og SV.',
  claimed,
);
assert.ok(
  second.segments.every((s) => s.kind !== 'party' || s.partyId !== 'H'),
  'andre pass skal ikke markere Høyre igjen i samme tekst uten ny claim',
);

const pageClaim = new Set<string>();
const blockA = segmentPartyInlineText('SV mener noe.', pageClaim);
for (const id of blockA.newlyClaimed) pageClaim.add(id);
const blockB = segmentPartyInlineText('Senere nevner SV igjen.', pageClaim);
assert.equal(
  blockB.segments.filter((s) => s.kind === 'party').length,
  0,
  'maks én markering per parti per side',
);

const overlapping = segmentPartyInlineText('Fremskrittspartiet (FrP)', new Set());
const parties = overlapping.segments
  .filter((s) => s.kind === 'party')
  .map((s) => s.partyId);
assert.equal(parties.length, 1, 'overlappende treff skal kun gi én markering');

console.log('lib/saker/party-inline-match.test.ts OK');