import assert from 'node:assert/strict';
import { parseFormbricksQuestions } from '@/lib/admin/formbricks/parse-survey';

const questions = parseFormbricksQuestions([
  {
    id: 'q1',
    type: 'openText',
    headline: {
      default: '<p class="fb-editor-paragraph">Hva lurer du på?</p>',
    },
    choices: [],
  },
]);

assert.equal(questions.length, 1);
assert.equal(questions[0]?.headline, 'Hva lurer du på?');
assert.equal(questions[0]?.headline.includes('<'), false);

console.log('lib/admin/formbricks/parse-survey.test.ts: ok');