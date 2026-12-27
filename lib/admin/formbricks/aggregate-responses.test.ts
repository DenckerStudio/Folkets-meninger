import assert from 'node:assert/strict';
import { aggregateFormbricksResponses } from '@/lib/admin/formbricks/aggregate-responses';
import type { FormbricksQuestionSummary } from '@/lib/admin/formbricks/types';

const questions: FormbricksQuestionSummary[] = [
  {
    id: 'q1',
    type: 'multipleChoiceSingle',
    headline: 'Velg én',
    required: true,
    choices: [
      { id: 'a', label: 'Ja' },
      { id: 'b', label: 'Nei' },
    ],
  },
  {
    id: 'q2',
    type: 'openText',
    headline: 'Fritekst',
    required: false,
    choices: [],
  },
];

const { aggregates, freeTextAnswers } = aggregateFormbricksResponses({
  questions,
  responses: [
    {
      id: 'r1',
      surveyId: 's1',
      createdAt: new Date().toISOString(),
      finished: true,
      data: { q1: 'a', q2: 'Klima er vanskelig' },
    },
    {
      id: 'r2',
      surveyId: 's1',
      createdAt: new Date().toISOString(),
      finished: true,
      data: { q1: 'b', q2: 'Mer om Stortinget' },
    },
  ],
});

assert.equal(aggregates[0]?.type, 'choice');
if (aggregates[0]?.type === 'choice') {
  assert.equal(aggregates[0].distribution[0]?.count, 1);
  assert.equal(aggregates[0].distribution[1]?.count, 1);
}
assert.equal(freeTextAnswers.length, 2);

console.log('lib/admin/formbricks/aggregate-responses.test.ts: ok');