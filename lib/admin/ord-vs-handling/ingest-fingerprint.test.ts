import assert from 'node:assert/strict';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';
import { buildOrdVsHandlingIngestFingerprint } from '@/lib/admin/ord-vs-handling/ingest-fingerprint';

const form: OrdVsHandlingFormPayload = {
  workingTitle: 'Test',
  subject: { kind: 'enkeltpolitiker', actorName: 'Ola Nordmann', actorId: '123' },
  statement: {
    date: '2024-01-01',
    summary: 'Et løfte om noe konkret som skal holdes.',
    primarySourceUrl: 'https://example.com/a',
  },
  stortingetVote: {
    issueId: '999',
    date: '2024-02-02',
    position: 'for',
    primarySourceUrl: 'https://www.stortinget.no/a',
  },
  alternativeProposal: { checked: true, reference: 'ref', rationale: null },
  counterpart: {
    mode: 'missing_documents',
    oppositionView: null,
    governmentView: null,
    missingNote: 'Mangler dokumentasjon for motparten foreløpig.',
  },
};

const a = buildOrdVsHandlingIngestFingerprint(form);
const b = buildOrdVsHandlingIngestFingerprint(structuredClone(form));
assert.equal(a, b);
assert.match(a, /^[a-f0-9]{64}$/);

const tweaked = structuredClone(form);
tweaked.statement.date = '2024-01-02';
assert.notEqual(a, buildOrdVsHandlingIngestFingerprint(tweaked));

console.log('lib/admin/ord-vs-handling/ingest-fingerprint.test.ts ok');