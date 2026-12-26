import assert from 'node:assert/strict';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';
import { assessOrdVsHandlingApprovalReadiness } from '@/lib/admin/ord-vs-handling/approval-gate';

const readyForm: OrdVsHandlingFormPayload = {
  workingTitle: 'Skatteløfte mot votering',
  subject: {
    kind: 'partilinje',
    actorName: 'Arbeiderpartiet',
    partyCode: 'A',
  },
  statement: {
    date: '2024-03-12',
    summary:
      'Partiet sa i partiprogrammet at formuesskatten skal beholdes uendret frem mot neste stortingsperiode.',
    primarySourceUrl: 'https://example.com/program',
  },
  stortingetVote: {
    issueId: '103102',
    date: '2025-06-01',
    position: 'mot',
    primarySourceUrl: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=103102',
  },
  alternativeProposal: {
    checked: true,
    reference: 'Dokument 12:3 (2024–2025) alternativt forslag',
    rationale: null,
  },
  counterpart: {
    mode: 'missing_documents',
    oppositionView: null,
    governmentView: null,
    missingNote: 'Motpartens syn foreligger ikke i dokumentene ennå.',
  },
};

const blocked = structuredClone(readyForm);
blocked.alternativeProposal.checked = false;

assert.equal(assessOrdVsHandlingApprovalReadiness(readyForm).canApprove, true);
const blockedResult = assessOrdVsHandlingApprovalReadiness(blocked);
assert.equal(blockedResult.canApprove, false);
assert.ok(
  blockedResult.blockers.some((line) => line.includes('alternativeProposalChecked')),
);

const unverifiedVote = structuredClone(readyForm);
unverifiedVote.stortingetVote.position = 'ikke_verifisert';
const unverifiedResult = assessOrdVsHandlingApprovalReadiness(unverifiedVote);
assert.equal(unverifiedResult.canApprove, false);
assert.ok(
  unverifiedResult.blockers.some((line) =>
    line.includes('Mangler verifisert votering'),
  ),
);

console.log('lib/admin/ord-vs-handling/approval-gate.test.ts ok');