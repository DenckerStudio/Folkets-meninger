import assert from 'node:assert/strict';
import {
  isExactIsoDate,
  scanWithVoteAgainstContext,
} from '@/lib/admin/ord-vs-handling/text-guard';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';
import {
  normalizeOrdVsHandlingForm,
  validateOrdVsHandlingForm,
} from '@/lib/admin/ord-vs-handling/validation';
import { buildOrdVsHandlingFactReceipt } from '@/lib/admin/ord-vs-handling/fact-receipt';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';

const baseForm: OrdVsHandlingFormPayload = {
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
    rationale: 'Partiet fremmet eget alternativt forslag før votering.',
  },
  counterpart: {
    mode: 'missing_documents',
    oppositionView: null,
    governmentView: null,
    missingNote: 'Motpartens syn foreligger ikke i dokumentene ennå.',
  },
};

assert.equal(isExactIsoDate('2024-03-12'), true);
assert.equal(isExactIsoDate('i går'), false);
assert.equal(isExactIsoDate('2024-13-40'), false);

const relScan = scanWithVoteAgainstContext(
  ['Vi skrev i går at partiet stemte mot'],
  'for',
  false,
);
assert.ok(relScan.relativeTime.includes('i-gar'));

const motiveScan = scanWithVoteAgainstContext(
  ['Partiet stemte mot fordi de ønsker lavere skatt'],
  'mot',
  false,
);
assert.ok(motiveScan.motiveWords.length > 0);
assert.equal(motiveScan.votedAgainstWithoutCheck, true);

const valid = validateOrdVsHandlingForm(baseForm);
assert.equal(valid.ok, true);

const missingAlt = validateOrdVsHandlingForm({
  ...baseForm,
  alternativeProposal: { checked: false, reference: null, rationale: null },
});
assert.equal(missingAlt.ok, false);
assert.ok(
  missingAlt.issues.some((issue) => issue.field === 'alternativeProposal.checked'),
);

const badDate = validateOrdVsHandlingForm({
  ...baseForm,
  statement: { ...baseForm.statement, date: 'forrige uke' },
});
assert.equal(badDate.ok, false);

const receipt = buildOrdVsHandlingFactReceipt(baseForm, valid);
assert.equal(receipt.hindsight, true);
assert.equal(receipt.document_ids.sak_id, '103102');
assert.equal(receipt.alternative_proposal_check.ok, true);

const parsed = parseEditorialFactReceipt(JSON.stringify(receipt));
assert.equal(parsed.kind, 'structured');
if (parsed.kind === 'structured') {
  assert.ok(parsed.verifiedDates.length >= 2);
  assert.ok(parsed.sources.length >= 2);
}

const normalized = normalizeOrdVsHandlingForm({ form: baseForm });
assert.equal(normalized, null);
assert.ok(normalizeOrdVsHandlingForm(baseForm));

console.log('lib/admin/ord-vs-handling/validation.test.ts ok');