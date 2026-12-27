import assert from 'node:assert/strict';
import {
  e2eApprovePollSuggestion,
  e2eGetPollDraft,
  e2eGetPollSuggestion,
  e2eInsertPollSuggestion,
  e2eUpdatePollDraft,
  e2eUpdatePollSuggestion,
  resetFormbricksE2ePollStore,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';

async function main() {
  process.env.FM_FORMBRICKS_E2E = '1';
  resetFormbricksE2ePollStore();

  const suggestionId = e2eInsertPollSuggestion({
    surveyId: 'e2e-survey',
    surveyName: 'E2E survey',
    suggestedTitle: 'Redigeringstest',
    suggestedQuestion: 'Skal redaksjonen teste redigering?',
    themeSummary: 'Sammendrag før lagring som er langt nok til validering.',
    responseSampleCount: 2,
  });

  assert.ok(
    e2eUpdatePollSuggestion(suggestionId, {
      headline: 'Oppdatert tema',
      question: 'Skal avstemningsspørsmålet vises riktig?',
      summary: 'Oppdatert ingress som fortsatt er lang nok.',
    }),
  );

  const editedSuggestion = e2eGetPollSuggestion(suggestionId);
  assert.equal(editedSuggestion?.suggested_question, 'Skal avstemningsspørsmålet vises riktig?');

  const pollId = await e2eApprovePollSuggestion(suggestionId);
  assert.ok(pollId);

  const pollDraft = e2eGetPollDraft(pollId);
  assert.equal(pollDraft?.title, 'Skal avstemningsspørsmålet vises riktig?');
  assert.equal(pollDraft?.headline, 'Oppdatert tema');

  assert.ok(
    e2eUpdatePollDraft(pollId!, {
      headline: 'Endelig tema',
      question: 'Endelig avstemningsspørsmål her?',
      summary: 'Endelig ingress som fortsatt er lang nok.',
    }),
  );
  assert.ok(e2eGetPollDraft(pollId!));

  assert.equal(e2eGetPollDraft(pollId)?.title, 'Endelig avstemningsspørsmål her?');

  console.log('lib/admin/formbricks/e2e-poll-suggestions-flow.test.ts: ok');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});