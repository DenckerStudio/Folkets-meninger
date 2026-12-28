import assert from 'node:assert/strict';
import { buildPollThresholdFactReceipt } from '@/lib/admin/poll-threshold/internal-fact-receipt';

const receipt = buildPollThresholdFactReceipt({
  candidateId: 'c1',
  researchTopicId: 't1',
  issueId: '200001',
  deterministic: { for_count: 0, against_count: 0 },
  sources: [{ label: 'Research-tema', url: null }],
  generatedAt: '2026-01-01T00:00:00.000Z',
});

assert.match(receipt, /fm-admin-poll-threshold-fact-receipt-v1/);
assert.match(receipt, /admin_only/);

console.log('lib/admin/poll-threshold/build-poll-draft-text.test.ts: ok');