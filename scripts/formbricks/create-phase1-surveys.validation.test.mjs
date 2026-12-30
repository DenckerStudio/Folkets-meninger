import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assertValidActionClassForTrigger, validateSurveyBodyForPhase1 } from './lib/formbricks-62-validation.mjs';
import { buildSurveyBody, triggerFromActionClass } from './lib/survey-body.mjs';

const sampleActionClass = {
  id: 'ac_1',
  name: 'first_poll_voted',
  key: 'first_poll_voted',
  type: 'code',
  workspaceId: 'ws_1',
  description: 'test',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  noCodeConfig: null,
};

test('trigger bruker hele actionClass-objektet fra API', () => {
  const trigger = triggerFromActionClass(sampleActionClass);
  assert.equal(trigger.actionClass.id, 'ac_1');
  assert.equal(trigger.actionClass.noCodeConfig, null);
  assertValidActionClassForTrigger(trigger.actionClass);
});

test('survey body uten singleUse og med Send på siste spørsmål', () => {
  const { body } = buildSurveyBody(
    {
      name: 'FM fase 1 – test',
      type: 'link',
      status: 'draft',
      workspaceId: 'ws_1',
      questions: [
        {
          id: 'useful',
          type: 'multipleChoiceSingle',
          headline: 'Nyttig?',
          choices: ['Ja', 'Nei'],
        },
      ],
    },
    { actionClassForTrigger: null, existingSurvey: null, languageSettings: undefined },
  );
  assert.equal(body.singleUse.enabled, false);
  assert.equal(body.singleUse.isEncrypted, true);
  assert.equal(body.questions[0]?.backButtonLabel?.default, 'Tilbake');
  assert.equal(body.endings[0]?.buttonLabel, undefined);
  validateSurveyBodyForPhase1(body);
});