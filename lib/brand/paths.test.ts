import assert from 'node:assert/strict';
import test from 'node:test';
import { BRAND_ASSET_VERSION, brandPublicUrl } from './paths';

test('brandPublicUrl appends version query', () => {
  assert.equal(brandPublicUrl('/brand/svg/symbol-light.svg'), `/brand/svg/symbol-light.svg?v=${BRAND_ASSET_VERSION}`);
});