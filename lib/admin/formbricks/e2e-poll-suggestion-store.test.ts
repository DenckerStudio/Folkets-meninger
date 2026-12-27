import assert from 'node:assert/strict';
import {
  e2eApprovePollSuggestion,
  e2eListPendingPollSuggestions,
  e2eDismissPollSuggestion,
  e2eInsertPollSuggestion,
  resetFormbricksE2ePollStore,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';

resetFormbricksE2ePollStore();
const id = e2eInsertPollSuggestion({
  surveyId: 's1',
  surveyName: 'Test',
  suggestedTitle: 'Klimaavstemning',
  suggestedQuestion: 'Skal vi ha mer klima?',
  themeSummary: 'Mange lurer på klima.',
  responseSampleCount: 3,
});

assert.equal(e2eListPendingPollSuggestions().length, 1);
const pollId = e2eApprovePollSuggestion(id);
assert.ok(pollId);
assert.equal(e2eListPendingPollSuggestions().length, 0);

resetFormbricksE2ePollStore();
const id2 = e2eInsertPollSuggestion({
  surveyId: 's1',
  surveyName: 'Test',
  suggestedTitle: 'X',
  suggestedQuestion: 'Langt spørsmål her?',
  themeSummary: 'Sammendrag',
  responseSampleCount: 0,
});
assert.ok(e2eDismissPollSuggestion(id2));
assert.equal(e2eListPendingPollSuggestions().length, 0);

console.log('lib/admin/formbricks/e2e-poll-suggestion-store.test.ts: ok');