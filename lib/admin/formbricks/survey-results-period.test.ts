import assert from 'node:assert/strict';
import { parseFormbricksResultsPeriodDays } from '@/lib/admin/formbricks/period';
import { filterResponsesByPeriod, parseFormbricksResponses } from '@/lib/admin/formbricks/parse-responses';

assert.equal(parseFormbricksResultsPeriodDays('7'), 7);
assert.equal(parseFormbricksResultsPeriodDays('all'), null);
assert.equal(parseFormbricksResultsPeriodDays(''), 30);
assert.equal(parseFormbricksResultsPeriodDays(null), 30);

const responses = parseFormbricksResponses([
  {
    id: '1',
    surveyId: 's',
    createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    finished: true,
    data: {},
  },
  {
    id: '2',
    surveyId: 's',
    createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
    finished: true,
    data: {},
  },
]);

const week = filterResponsesByPeriod(responses, 7);
assert.equal(week.length, 1);

console.log('lib/admin/formbricks/survey-results-period.test.ts: ok');