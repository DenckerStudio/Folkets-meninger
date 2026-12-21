import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FUTURE_POLITIKER_TAB_MEDIA,
  POLITIKER_TABS,
  POLITIKER_TAB_IDS,
  isPolitikerTabId,
} from '@/components/politikere/politiker-tabs';

test('visible politician tabs include I media (fase 4)', () => {
  assert.deepEqual(POLITIKER_TAB_IDS, ['oversikt', 'stemmer', 'sporsmal', 'saker', 'media']);
  assert.equal(
    POLITIKER_TABS.some((tab) => tab.label.toLowerCase().includes('offisielle')),
    false,
  );
  assert.equal(
    POLITIKER_TABS.some((tab) => tab.label.toLowerCase().includes('folkets meninger')),
    false,
  );
});

test('media tab is visible with label I media', () => {
  assert.equal(FUTURE_POLITIKER_TAB_MEDIA.id, 'media');
  assert.equal(FUTURE_POLITIKER_TAB_MEDIA.label, 'I media');
  assert.equal(FUTURE_POLITIKER_TAB_MEDIA.userVisible, true);
  assert.equal(POLITIKER_TABS.some((tab) => tab.id === 'media'), true);
  assert.equal(isPolitikerTabId('media'), true);
});

test('sporsmal and saker are valid tab ids', () => {
  assert.equal(isPolitikerTabId('sporsmal'), true);
  assert.equal(isPolitikerTabId('saker'), true);
});