import assert from 'node:assert/strict';
import { isPersonvernSiteFeedbackCategory } from '@/lib/admin/site-feedback/personvern-henvendelse';

assert.equal(isPersonvernSiteFeedbackCategory('personvern'), true);
assert.equal(isPersonvernSiteFeedbackCategory('idé'), false);

console.log('lib/admin/henvendelser/content-drafts.test.ts: ok');