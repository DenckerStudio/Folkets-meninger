import assert from 'node:assert/strict';
import test from 'node:test';
import {
  shouldLoadLandingScrollAnimations,
  shouldLoadLandingWebGlMesh,
} from './heavy-visual-eligibility';

test('shouldLoadLandingWebGlMesh is false when reduced motion', () => {
  assert.equal(shouldLoadLandingWebGlMesh(true), false);
});

test('shouldLoadLandingScrollAnimations is false when reduced motion', () => {
  assert.equal(shouldLoadLandingScrollAnimations(true), false);
});