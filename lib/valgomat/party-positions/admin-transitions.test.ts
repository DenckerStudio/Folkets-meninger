import assert from 'node:assert/strict';
import {
  isValgomatPartyPositionAdminAction,
  parseValgomatPartyPositionActionBody,
  parseValgomatPartyPositionListQuery,
} from '@/lib/valgomat/party-positions/admin-schema';
import {
  nextValgomatPartyPositionStatusForAction,
  shouldClearReviewFieldsOnTransition,
  validateValgomatPartyPositionStatusTransition,
} from '@/lib/valgomat/party-positions/admin-transitions';

assert.equal(isValgomatPartyPositionAdminAction('godkjenn'), true);
assert.equal(isValgomatPartyPositionAdminAction('ugyldig'), false);

assert.equal(validateValgomatPartyPositionStatusTransition('utkast', 'godkjenn'), null);
assert.equal(validateValgomatPartyPositionStatusTransition('utkast', 'avvis'), null);
assert.ok(
  validateValgomatPartyPositionStatusTransition('godkjent', 'godkjenn')?.includes('utkast'),
);
assert.ok(
  validateValgomatPartyPositionStatusTransition('avvist', 'avvis')?.includes('utkast'),
);

assert.equal(
  validateValgomatPartyPositionStatusTransition('godkjent', 'tilbakestill_utkast'),
  null,
);
assert.equal(
  validateValgomatPartyPositionStatusTransition('avvist', 'tilbakestill_utkast'),
  null,
);
assert.ok(
  validateValgomatPartyPositionStatusTransition('utkast', 'tilbakestill_utkast')?.length,
);

assert.equal(nextValgomatPartyPositionStatusForAction('godkjenn'), 'godkjent');
assert.equal(nextValgomatPartyPositionStatusForAction('avvis'), 'avvist');
assert.equal(nextValgomatPartyPositionStatusForAction('tilbakestill_utkast'), 'utkast');

assert.equal(shouldClearReviewFieldsOnTransition('tilbakestill_utkast'), true);
assert.equal(shouldClearReviewFieldsOnTransition('godkjenn'), false);

const defaultQuery = parseValgomatPartyPositionListQuery({});
assert.equal(defaultQuery.ok, true);
if (defaultQuery.ok) {
  assert.equal(defaultQuery.input.status, 'utkast');
  assert.equal(defaultQuery.input.limit, 100);
}

const badParti = parseValgomatPartyPositionListQuery({ parti_id: 'ZZZ' });
assert.equal(badParti.ok, false);

const bodyOk = parseValgomatPartyPositionActionBody({ begrunnelse: '  kort notat  ' });
assert.equal(bodyOk.ok, true);
if (bodyOk.ok) {
  assert.equal(bodyOk.input.begrunnelse, 'kort notat');
}

const bodyBad = parseValgomatPartyPositionActionBody({ begrunnelse: 1 });
assert.equal(bodyBad.ok, false);

console.log('lib/valgomat/party-positions/admin-transitions.test.ts ok');