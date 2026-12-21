import assert from 'node:assert/strict';
import { buildOrdVsHandlingRows } from '@/lib/stortinget-sporsmal/crosslink/words-vs-action';
import type { SporsmalCrosslinkRow } from '@/lib/stortinget-sporsmal/crosslink/types';
import type { PolitikerStemmerRow } from '@/lib/politiker-profile-stemmer-model';

const sporsmal: SporsmalCrosslinkRow = {
  id: '9',
  title: 'Spørsmål om helse',
  status: null,
  sporsmalType: 'skriftlig',
  datertDato: '2026-02-01',
  besvartDato: '2026-02-05',
  sporsmalFraId: 'P1',
  sporsmalFraNavn: 'Kari',
  sporsmalTilId: null,
  sporsmalTilNavn: null,
  besvartAvId: null,
  besvartAvNavn: null,
  relatedIssueIds: ['500'],
  emner: ['Helse'],
};

const stemmerRow = {
  issueId: '500',
  sakTitle: 'Helselov',
  sakHref: '/dashboard/sak/500',
  voteringId: '77',
  voteringTema: 'Innstillingen',
  votedAtIso: null,
  votedAtLabel: null,
  representantVote: 'mot',
  partyLine: 'for',
  votedAgainstParty: true,
  poll: null,
  pollTotalsPublic: null,
  pollFylkeTotalsPublic: null,
  pollFylkeName: null,
  pollOpen: false,
  pollHref: null,
  comparableWithUsers: false,
  alignsWithUsers: false,
} satisfies PolitikerStemmerRow;

const rows = buildOrdVsHandlingRows({
  sporsmalRows: [sporsmal],
  issueContexts: [{ issueId: '500', emner: ['Helse'] }],
  issueTitleById: new Map([['500', 'Helselov']]),
  stemmerRows: [stemmerRow],
  politicianId: 'P1',
});

assert.equal(rows.length, 1);
assert.equal(rows[0]?.representantVote, 'mot');
assert.equal(rows[0]?.sporsmalId, '9');
assert.equal(rows[0]?.temaLabel, 'Helse');

const empty = buildOrdVsHandlingRows({
  sporsmalRows: [sporsmal],
  issueContexts: [{ issueId: '500', emner: ['Helse'] }],
  issueTitleById: new Map([['500', 'Helselov']]),
  stemmerRows: [],
  politicianId: 'P1',
});
assert.equal(empty.length, 0);

console.log('lib/stortinget-sporsmal/crosslink/words-vs-action.test.ts ok');