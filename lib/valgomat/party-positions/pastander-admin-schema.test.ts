import assert from 'node:assert/strict';
import {
  parseValgomatPastanderAdminListQuery,
  parseValgomatPastanderCreateBody,
  parseValgomatPastanderUpdateBody,
} from '@/lib/valgomat/party-positions/pastander-admin-schema';

const listDefaults = parseValgomatPastanderAdminListQuery({});
assert.equal(listDefaults.ok, true);
if (listDefaults.ok) {
  assert.equal(listDefaults.input.aktiv, 'true');
}

const createOk = parseValgomatPastanderCreateBody({
  stortinget_issue_id: '103102',
  tekst: ' Norge bør satse mer på fornybar energi ',
});
assert.equal(createOk.ok, true);
if (createOk.ok) {
  assert.equal(createOk.input.tekst, 'Norge bør satse mer på fornybar energi');
}

const createBad = parseValgomatPastanderCreateBody({ stortinget_issue_id: '', tekst: '' });
assert.equal(createBad.ok, false);

const updateOk = parseValgomatPastanderUpdateBody({ tekst: 'Oppdatert tekst' });
assert.equal(updateOk.ok, true);

const updateEmpty = parseValgomatPastanderUpdateBody({});
assert.equal(updateEmpty.ok, false);

console.log('lib/valgomat/party-positions/pastander-admin-schema.test.ts ok');