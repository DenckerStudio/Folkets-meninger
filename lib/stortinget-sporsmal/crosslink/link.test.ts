import assert from 'node:assert/strict';
import { linkSporsmalToIssues, pickRelatedSporsmalForIssue } from '@/lib/stortinget-sporsmal/crosslink/link';
import type { SporsmalCrosslinkRow } from '@/lib/stortinget-sporsmal/crosslink/types';

const sporsmalA: SporsmalCrosslinkRow = {
  id: '1',
  title: 'Oljeutvinning',
  status: null,
  sporsmalType: 'skriftlig',
  datertDato: '2026-01-01',
  besvartDato: null,
  sporsmalFraId: 'REP1',
  sporsmalFraNavn: 'Ola',
  sporsmalTilId: null,
  sporsmalTilNavn: 'minister',
  besvartAvId: null,
  besvartAvNavn: null,
  relatedIssueIds: ['103102'],
  emner: ['Petroleum'],
};

const sporsmalB: SporsmalCrosslinkRow = {
  ...sporsmalA,
  id: '2',
  relatedIssueIds: [],
  emner: ['Petroleum', 'Klima'],
};

const issue = { issueId: '103102', emner: ['Petroleum', 'Klima'] };

const links = linkSporsmalToIssues([sporsmalA, sporsmalB], [issue], {
  politicianIds: ['REP1'],
});
assert.ok(links.some((l) => l.sporsmalId === '1' && (l.via === 'related_issue_ids' || l.via === 'both')));
assert.ok(links.some((l) => l.sporsmalId === '2' && l.via === 'emner'));

const unrelatedPolitician = linkSporsmalToIssues([sporsmalA], [issue], { politicianIds: ['OTHER'] });
assert.equal(unrelatedPolitician.length, 0);

const related = pickRelatedSporsmalForIssue(issue, [sporsmalA, sporsmalB], 5);
assert.equal(related.length, 2);
assert.equal(related[0]?.sporsmal.id, '1');

console.log('lib/stortinget-sporsmal/crosslink/link.test.ts ok');