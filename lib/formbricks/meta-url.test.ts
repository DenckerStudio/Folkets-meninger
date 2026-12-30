import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH,
  limitFormbricksInlineFreeTextLength,
  prepareFormbricksInlineFreeTextForSubmit,
  sanitizeUrlForFormbricksMeta,
} from '@/lib/formbricks/meta-url';

test('sanitizeUrlForFormbricksMeta strips query and hash', () => {
  assert.equal(
    sanitizeUrlForFormbricksMeta('https://www.folkets-meninger.no/blogg/test?q=hemmelig#sec'),
    'https://www.folkets-meninger.no/blogg/test',
  );
});

test('limitFormbricksInlineFreeTextLength keeps interior spaces', () => {
  assert.equal(limitFormbricksInlineFreeTextLength('Dette er en test'), 'Dette er en test');
});

test('prepareFormbricksInlineFreeTextForSubmit trims on submit', () => {
  assert.equal(prepareFormbricksInlineFreeTextForSubmit('  hei  '), 'hei');
  const long = 'a'.repeat(FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH + 20);
  assert.equal(
    prepareFormbricksInlineFreeTextForSubmit(long).length,
    FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH,
  );
});