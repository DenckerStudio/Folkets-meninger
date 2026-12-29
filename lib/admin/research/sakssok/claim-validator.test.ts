import assert from 'node:assert/strict';
import {
  applyClaimValidation,
  validateClaimAgainstSourceText,
} from '@/lib/admin/research/sakssok/claim-validator';

const source = 'Statens vegvesen sa 2025-10-03 at FSD ikke er godkjent i Norge. LOV-2020-01-01-1';

assert.equal(
  validateClaimAgainstSourceText('FSD ikke er godkjent 2025-10-03', source).verified,
  true,
);

assert.equal(validateClaimAgainstSourceText('Godkjenning i dag', source).verified, false);
assert.match(
  validateClaimAgainstSourceText('Godkjenning i dag', source).flag ?? '',
  /relativ_tid/,
);

const applied = applyClaimValidation(
  {
    text: 'FSD ikke er godkjent 2025-10-03',
    url: 'https://example.test',
    date: '2025-10-03',
  },
  source,
);
assert.equal(applied.verified, true);

console.log('lib/admin/research/sakssok/claim-validator.test.ts: ok');