import assert from 'node:assert/strict';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';
import {
  isOrdVsHandlingVoteVerified,
  normalizeOrdVsHandlingVotePosition,
  ordVsHandlingIngestRequiresPassingValidation,
} from '@/lib/admin/ord-vs-handling/vote-verification';
import { assessOrdVsHandlingApprovalReadiness } from '@/lib/admin/ord-vs-handling/approval-gate';
import {
  normalizeOrdVsHandlingForm,
  validateOrdVsHandlingForm,
} from '@/lib/admin/ord-vs-handling/validation';

assert.equal(normalizeOrdVsHandlingVotePosition(null), 'ikke_verifisert');
assert.equal(normalizeOrdVsHandlingVotePosition(undefined), 'ikke_verifisert');
assert.equal(normalizeOrdVsHandlingVotePosition('ikke_verifisert'), 'ikke_verifisert');
assert.equal(normalizeOrdVsHandlingVotePosition('ukjent'), 'ikke_verifisert');
assert.equal(normalizeOrdVsHandlingVotePosition('mot'), 'mot');
assert.equal(isOrdVsHandlingVoteVerified('for'), true);
assert.equal(isOrdVsHandlingVoteVerified('ikke_verifisert'), false);

const ingestFormShell = {
  workingTitle: 'Utkast uten verifisert votering',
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
    primarySourceUrl: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=103102',
  },
  alternativeProposal: {
    checked: false,
    reference: null,
    rationale: null,
  },
  counterpart: {
    mode: 'missing_documents',
    oppositionView: null,
    governmentView: null,
    missingNote: 'Motpartens syn foreligger ikke i dokumentene ennå.',
  },
};

const unverifiedNormalized = normalizeOrdVsHandlingForm({
  ...ingestFormShell,
  stortingetVote: { ...ingestFormShell.stortingetVote, position: null },
});
assert.ok(unverifiedNormalized);
assert.equal(unverifiedNormalized!.stortingetVote.position, 'ikke_verifisert');

const unverifiedValidation = validateOrdVsHandlingForm(unverifiedNormalized!);
assert.equal(unverifiedValidation.ok, true);
assert.ok(
  unverifiedValidation.issues.some(
    (issue) =>
      issue.field === 'stortingetVote.position' && issue.severity === 'warning',
  ),
);
assert.equal(ordVsHandlingIngestRequiresPassingValidation(unverifiedNormalized!), false);
assert.equal(
  assessOrdVsHandlingApprovalReadiness(unverifiedNormalized!).canApprove,
  false,
);

const verifiedForm: OrdVsHandlingFormPayload = {
  ...ingestFormShell,
  stortingetVote: {
    ...ingestFormShell.stortingetVote,
    position: 'mot',
  },
  alternativeProposal: {
    checked: true,
    reference: 'Dokument 12:3 (2024–2025) alternativt forslag',
    rationale: null,
  },
} as OrdVsHandlingFormPayload;

assert.equal(ordVsHandlingIngestRequiresPassingValidation(verifiedForm), true);
assert.equal(validateOrdVsHandlingForm(verifiedForm).ok, true);

console.log('lib/admin/ord-vs-handling/vote-verification.test.ts ok');