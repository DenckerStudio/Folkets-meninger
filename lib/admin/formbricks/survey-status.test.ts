import assert from 'node:assert/strict';
import { formbricksSurveyStatusLabel } from '@/lib/admin/formbricks/survey-status';

assert.equal(formbricksSurveyStatusLabel('inProgress'), 'Pågår');
assert.equal(formbricksSurveyStatusLabel('draft'), 'Utkast');
assert.equal(formbricksSurveyStatusLabel('custom'), 'custom');

console.log('lib/admin/formbricks/survey-status.test.ts: ok');