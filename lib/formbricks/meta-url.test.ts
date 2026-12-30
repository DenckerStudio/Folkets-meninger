import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  clampFormbricksInlineFreeText,
  FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH,
  sanitizeUrlForFormbricksMeta,
} from '@/lib/formbricks/meta-url';

test('sanitizeUrlForFormbricksMeta strips query and hash', () => {
  assert.equal(
    sanitizeUrlForFormbricksMeta('https://www.folkets-meninger.no/blogg/test?q=hemmelig#sec'),
    'https://www.folkets-meninger.no/blogg/test',
  );
});

test('clampFormbricksInlineFreeText respects max length', () => {
  const long = 'a'.repeat(FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH + 20);
  assert.equal(clampFormbricksInlineFreeText(long).length, FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH);
});