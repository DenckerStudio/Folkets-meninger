import assert from 'node:assert/strict';
import {
  getSporsmalDetailHeading,
  getSporsmalQuestionBody,
  getSporsmalSecondaryStatusLabel,
  getSporsmalTitle,
  type StortingetSporsmal,
} from '@/lib/stortinget-sporsmal';

const longText = 'A'.repeat(250);

const item: StortingetSporsmal = {
  id: '42',
  tittel: 'Kort tittel',
  sporsmal: longText,
  status: '1',
  besvart_dato: '2026-06-01',
};

const listOnly: StortingetSporsmal = { id: '1', sporsmal: longText };
assert.equal(getSporsmalTitle(listOnly).endsWith('…'), true);
assert.ok(getSporsmalTitle(listOnly).length <= 203);
assert.equal(getSporsmalQuestionBody(item), longText);
assert.equal(getSporsmalQuestionBody(item).length, 250);
assert.equal(getSporsmalDetailHeading(item), 'Kort tittel');

assert.equal(getSporsmalSecondaryStatusLabel('1', { besvart: true }), null);
assert.equal(getSporsmalSecondaryStatusLabel('besvart', { besvart: true }), null);
assert.equal(getSporsmalSecondaryStatusLabel('under_behandling', { besvart: true }), 'Under behandling');
assert.equal(getSporsmalSecondaryStatusLabel('1', { besvart: false }), 'Registrert');

console.log('lib/stortinget-sporsmal/display.test.ts ok');