import assert from 'node:assert/strict';
import {
  isGlitchTipFmProductProject,
  parseGlitchTipNumericCount,
  projectLabelFromSlug,
} from '@/lib/admin/drift/glitchtip-issues';

assert.equal(parseGlitchTipNumericCount('128'), 128);
assert.equal(parseGlitchTipNumericCount(9.2), 9);
assert.equal(projectLabelFromSlug('fm-web'), 'fm-web');
assert.equal(projectLabelFromSlug('fm-admin'), 'fm-admin');
assert.equal(projectLabelFromSlug('fm-web-prod'), 'fm-web-prod');
assert.equal(isGlitchTipFmProductProject('fm-web'), true);
assert.equal(isGlitchTipFmProductProject('fm-admin'), true);
assert.equal(isGlitchTipFmProductProject('folkets-admin'), false);
assert.equal(isGlitchTipFmProductProject('other-service'), false);

console.log('lib/admin/drift/glitchtip-issues.test.ts: ok');