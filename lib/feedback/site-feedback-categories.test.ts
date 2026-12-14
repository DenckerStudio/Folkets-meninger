import assert from 'node:assert/strict';
import { isSiteFeedbackCategory } from './site-feedback-categories';

assert.equal(isSiteFeedbackCategory('personvern'), true);
assert.equal(isSiteFeedbackCategory('skjevhet'), true);
assert.equal(isSiteFeedbackCategory('ukjent'), false);

console.log('site-feedback-categories tests passed');