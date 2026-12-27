import { validateFormbricksPollQuestionLength } from '@/lib/admin/formbricks/poll-question-limits';
import { htmlToPlainText } from '@/lib/html-document';
import { STORTINGET_POLL_NEUTRAL_SUMMARY_MAX } from '@/lib/polls/stortinget-poll-admin';

export type FormbricksPollDraftFields = {
  headline: string;
  question: string;
  summary: string;
};

export function normalizeFormbricksPollDraftFields(raw: {
  headline: unknown;
  question: unknown;
  summary: unknown;
}): { ok: true; value: FormbricksPollDraftFields } | { ok: false; error: string } {
  const headline = htmlToPlainText(typeof raw.headline === 'string' ? raw.headline : '').trim().slice(0, 200);
  const question = htmlToPlainText(typeof raw.question === 'string' ? raw.question : '').trim();
  const summary = htmlToPlainText(typeof raw.summary === 'string' ? raw.summary : '').trim().slice(
    0,
    STORTINGET_POLL_NEUTRAL_SUMMARY_MAX,
  );

  if (headline.length < 2) {
    return { ok: false, error: 'Tema-tittel må fylles ut' };
  }
  const questionCheck = validateFormbricksPollQuestionLength(question);
  if (!questionCheck.ok) {
    return { ok: false, error: questionCheck.error };
  }
  if (summary.length < 10) {
    return { ok: false, error: 'Sammendrag må fylles ut' };
  }

  return {
    ok: true,
    value: { headline, question: question.trim(), summary },
  };
}

/** Citizen polls: `title` er selve avstemningsspørsmålet på stemmeseddelen. */
export function pollRowTextFromFormbricksFields(fields: FormbricksPollDraftFields): {
  title: string;
  neutral_summary: string;
  formbricks_headline: string;
} {
  return {
    title: fields.question,
    neutral_summary: fields.summary,
    formbricks_headline: fields.headline,
  };
}