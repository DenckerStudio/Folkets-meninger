import assert from 'node:assert/strict';
import {
  e2eApprovePollSuggestion,
  e2eCountPollDrafts,
  e2eDismissPollSuggestion,
  e2eGetPollSuggestion,
  e2eInsertPollSuggestion,
  e2eListPendingPollSuggestions,
  e2eSetFailApproveAfterPollInsertForTests,
  e2eUpdatePollSuggestion,
  resetFormbricksE2ePollStore,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { pollRowTextFromFormbricksFields } from '@/lib/admin/formbricks/poll-draft-fields';

async function seedSuggestion() {
  return e2eInsertPollSuggestion({
    surveyId: 's1',
    surveyName: 'Test',
    suggestedTitle: 'Klimaavstemning',
    suggestedQuestion: 'Skal vi ha mer klima?',
    themeSummary: 'Mange lurer på klima.',
    responseSampleCount: 3,
  });
}

async function main() {
  resetFormbricksE2ePollStore();
  const id = await seedSuggestion();
  assert.equal(e2eListPendingPollSuggestions().length, 1);
  const pollId = await e2eApprovePollSuggestion(id);
  assert.ok(pollId);
  assert.equal(e2eListPendingPollSuggestions().length, 0);

  const mapped = pollRowTextFromFormbricksFields({
    headline: 'Klimaavstemning',
    question: 'Skal vi ha mer klima?',
    summary: 'Mange lurer på klima.',
  });
  assert.equal(mapped.title, 'Skal vi ha mer klima?');
  assert.equal(mapped.neutral_summary, 'Mange lurer på klima.');

  resetFormbricksE2ePollStore();
  const id2 = await seedSuggestion();
  assert.ok(await e2eDismissPollSuggestion(id2));
  assert.equal(e2eListPendingPollSuggestions().length, 0);

  resetFormbricksE2ePollStore();
  const raceId = await seedSuggestion();
  const results = await Promise.all([
    e2eApprovePollSuggestion(raceId),
    e2eApprovePollSuggestion(raceId),
    e2eDismissPollSuggestion(raceId),
  ]);
  const pollIds = results.filter((value): value is string => typeof value === 'string');
  const uniquePollIds = [...new Set(pollIds)];
  assert.equal(uniquePollIds.length, 1);
  assert.ok(uniquePollIds[0]);
  assert.equal(await e2eApprovePollSuggestion(raceId), uniquePollIds[0]);
  assert.equal(e2eCountPollDrafts(), 1);
  const dismissWins = results.some((value) => value === true);
  assert.equal(dismissWins && pollIds.length > 0, false);
  const afterRace = e2eGetPollSuggestion(raceId);
  assert.ok(afterRace);
  assert.notEqual(afterRace!.status, 'pending');

  resetFormbricksE2ePollStore();
  const failId = await seedSuggestion();
  e2eSetFailApproveAfterPollInsertForTests(true);
  await assert.rejects(() => e2eApprovePollSuggestion(failId), /e2e_approve_simulated_failure/);
  e2eSetFailApproveAfterPollInsertForTests(false);
  assert.equal(e2eCountPollDrafts(), 0);
  assert.equal(e2eGetPollSuggestion(failId)?.status, 'pending');
  const recoveredPollId = await e2eApprovePollSuggestion(failId);
  assert.ok(recoveredPollId);
  assert.equal(e2eCountPollDrafts(), 1);

  resetFormbricksE2ePollStore();
  const editId = await seedSuggestion();
  assert.ok(
    e2eUpdatePollSuggestion(editId, {
      headline: 'Ny tittel',
      question: 'Nytt langt spørsmål her?',
      summary: 'Oppdatert sammendrag som er langt nok.',
    }),
  );
  const edited = e2eGetPollSuggestion(editId);
  assert.equal(edited?.suggested_title, 'Ny tittel');
  assert.equal(edited?.suggested_question, 'Nytt langt spørsmål her?');

  console.log('lib/admin/formbricks/e2e-poll-suggestion-store.test.ts: ok');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});