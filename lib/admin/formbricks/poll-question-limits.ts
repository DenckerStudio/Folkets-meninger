import { STORTINGET_POLL_TITLE_MAX } from '@/lib/polls/stortinget-poll-admin';

/** Samme grense som `polls.title` for citizen-/stortingsavstemninger (stemmeseddel). */
export const FORMBRICKS_POLL_QUESTION_MAX = STORTINGET_POLL_TITLE_MAX;

export function validateFormbricksPollQuestionLength(
  question: string,
): { ok: true } | { ok: false; error: string } {
  const trimmed = question.trim();
  if (trimmed.length < 8) {
    return { ok: false, error: 'Avstemningsspørsmålet må fylles ut' };
  }
  if (trimmed.length > FORMBRICKS_POLL_QUESTION_MAX) {
    return {
      ok: false,
      error: `Avstemningsspørsmålet kan være maks ${FORMBRICKS_POLL_QUESTION_MAX} tegn`,
    };
  }
  return { ok: true };
}