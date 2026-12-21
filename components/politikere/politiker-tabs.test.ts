import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FUTURE_POLITIKER_TAB_MEDIA,
  POLITIKER_TABS,
  POLITIKER_TAB_IDS,
  isPolitikerTabId,
} from '@/components/politikere/politiker-tabs';

test('visible politician tabs match product fase 2 without offisielle svar', () => {
  assert.deepEqual(POLITIKER_TAB_IDS, ['oversikt', 'stemmer', 'sporsmal', 'saker']);
  assert.equal(
    POLITIKER_TABS.some((tab) => tab.label.toLowerCase().includes('offisielle')),
    false,
  );
  assert.equal(
    POLITIKER_TABS.some((tab) => tab.label.toLowerCase().includes('folkets meninger')),
    false,
  );
});

test('media tab is prepared for fase 4 but hidden from navigation', () => {
  assert.equal(FUTURE_POLITIKER_TAB_MEDIA.id, 'media');
  assert.equal(FUTURE_POLITIKER_TAB_MEDIA.userVisible, false);
  assert.equal(POLITIKER_TABS.some((tab) => tab.id === 'media'), false);
  assert.equal(isPolitikerTabId('media'), false);
});

test('sporsmal and saker are valid tab ids', () => {
  assert.equal(isPolitikerTabId('sporsmal'), true);
  assert.equal(isPolitikerTabId('saker'), true);
});