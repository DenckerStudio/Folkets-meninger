import assert from 'node:assert/strict';
import {
  capitalizeSentenceStart,
  formatBlogSentence,
  normalizeNbDateSpacing,
} from '@/lib/admin/hurtigspor/date-normalize';

assert.equal(normalizeNbDateSpacing('1.januar 2027 lovfestes ordningen.'), '1. januar 2027 lovfestes ordningen.');
assert.equal(normalizeNbDateSpacing('fra 15.mars 2027'), 'fra 15. mars 2027');
assert.equal(normalizeNbDateSpacing('30. desember 2026'), '30. desember 2026');

assert.equal(capitalizeSentenceStart('politiet skal være bevæpnet.'), 'Politiet skal være bevæpnet.');
assert.equal(
  formatBlogSentence('1.januar 2027 lovfestes ordningen om generell bevæpning av politiet.'),
  '1. januar 2027 lovfestes ordningen om generell bevæpning av politiet.',
);

console.log('lib/admin/hurtigspor/date-normalize.test.ts: ok');