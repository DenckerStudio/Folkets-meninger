import type { FormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { pollRowTextFromFormbricksFields } from '@/lib/admin/formbricks/poll-draft-fields';
import type { FormbricksPollSuggestionRow } from '@/lib/admin/formbricks/poll-suggestion-types';

export type E2eFormbricksPollDraft = {
  id: string;
  headline: string;
  title: string;
  neutralSummary: string;
  status: 'draft';
  track: 'citizen';
  createdAt: string;
  updatedAt: string;
  suggestionId: string;
};

type StoreSuggestion = FormbricksPollSuggestionRow & {
  status: 'pending' | 'dismissed' | 'approved';
  approved_poll_id: string | null;
};

let suggestionSeq = 1;
let pollSeq = 1;
const suggestions = new Map<string, StoreSuggestion>();
const pollDrafts = new Map<string, E2eFormbricksPollDraft>();
const suggestionLocks = new Map<string, Promise<void>>();

/** Test hook: throw after poll row is written but before suggestion is marked approved. */
let failApproveAfterPollInsertForTests = false;

export function e2eSetFailApproveAfterPollInsertForTests(value: boolean): void {
  failApproveAfterPollInsertForTests = value;
}

async function withSuggestionLock<T>(id: string, fn: () => T | Promise<T>): Promise<T> {
  const previous = suggestionLocks.get(id) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  suggestionLocks.set(
    id,
    previous.then(() => gate),
  );
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function resetFormbricksE2ePollStore(): void {
  suggestionSeq = 1;
  pollSeq = 1;
  suggestions.clear();
  pollDrafts.clear();
  suggestionLocks.clear();
}

export function e2eInsertPollSuggestion(input: {
  surveyId: string;
  surveyName: string;
  suggestedTitle: string;
  suggestedQuestion: string;
  themeSummary: string;
  responseSampleCount: number;
}): string {
  const id = `e2e-fb-suggestion-${suggestionSeq++}`;
  const now = new Date().toISOString();
  suggestions.set(id, {
    id,
    survey_id: input.surveyId,
    survey_name: input.surveyName,
    suggested_title: input.suggestedTitle,
    suggested_question: input.suggestedQuestion,
    theme_summary: input.themeSummary,
    response_sample_count: input.responseSampleCount,
    status: 'pending',
    created_at: now,
    approved_poll_id: null,
  });
  return id;
}

export function e2eListPendingPollSuggestions(): FormbricksPollSuggestionRow[] {
  return [...suggestions.values()]
    .filter((row) => row.status === 'pending')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((row) => ({
      id: row.id,
      survey_id: row.survey_id,
      survey_name: row.survey_name,
      suggested_title: row.suggested_title,
      suggested_question: row.suggested_question,
      theme_summary: row.theme_summary,
      response_sample_count: row.response_sample_count,
      status: row.status,
      created_at: row.created_at,
    }));
}

export function e2eGetPollSuggestion(id: string): StoreSuggestion | null {
  return suggestions.get(id) ?? null;
}

export function e2eFindPendingPollSuggestionBySurveyId(surveyId: string): string | null {
  const trimmed = surveyId.trim();
  if (!trimmed) return null;
  for (const row of suggestions.values()) {
    if (row.survey_id === trimmed && row.status === 'pending') {
      return row.id;
    }
  }
  return null;
}

export async function e2eDismissPollSuggestion(id: string): Promise<boolean> {
  return withSuggestionLock(id, () => {
    const row = suggestions.get(id);
    if (!row || row.status !== 'pending') return false;
    row.status = 'dismissed';
    suggestions.set(id, row);
    return true;
  });
}

export function e2eDismissPollSuggestionSync(id: string): boolean {
  const row = suggestions.get(id);
  if (!row || row.status !== 'pending') return false;
  row.status = 'dismissed';
  suggestions.set(id, row);
  return true;
}

export async function e2eApprovePollSuggestion(id: string): Promise<string | null> {
  return withSuggestionLock(id, () => {
    const row = suggestions.get(id);
    if (!row) return null;
    if (row.status === 'approved' && row.approved_poll_id) {
      return row.approved_poll_id;
    }
    if (row.status !== 'pending') return null;

    const fields: FormbricksPollDraftFields = {
      headline: row.suggested_title,
      question: row.suggested_question,
      summary: row.theme_summary,
    };
    const mapped = pollRowTextFromFormbricksFields(fields);
    const pollId = `e2e-fb-poll-${pollSeq++}`;
    const now = new Date().toISOString();
    const previousStatus = row.status;
    const previousApprovedPollId = row.approved_poll_id;
    pollDrafts.set(pollId, {
      id: pollId,
      headline: mapped.formbricks_headline,
      title: mapped.title,
      neutralSummary: mapped.neutral_summary,
      status: 'draft',
      track: 'citizen',
      createdAt: now,
      updatedAt: now,
      suggestionId: id,
    });
    try {
      if (failApproveAfterPollInsertForTests) {
        throw new Error('e2e_approve_simulated_failure');
      }
      row.status = 'approved';
      row.approved_poll_id = pollId;
      suggestions.set(id, row);
      return pollId;
    } catch (error) {
      pollDrafts.delete(pollId);
      row.status = previousStatus;
      row.approved_poll_id = previousApprovedPollId;
      suggestions.set(id, row);
      throw error;
    }
  });
}

/** Sync variant for existing callers; uses same lock chain. */
export function e2eApprovePollSuggestionSync(id: string): string | null {
  const row = suggestions.get(id);
  if (!row) return null;
  if (row.status === 'approved' && row.approved_poll_id) return row.approved_poll_id;
  if (row.status !== 'pending') return null;

  const mapped = pollRowTextFromFormbricksFields({
    headline: row.suggested_title,
    question: row.suggested_question,
    summary: row.theme_summary,
  });
  const pollId = `e2e-fb-poll-${pollSeq++}`;
  const now = new Date().toISOString();
  pollDrafts.set(pollId, {
    id: pollId,
    headline: mapped.formbricks_headline,
    title: mapped.title,
    neutralSummary: mapped.neutral_summary,
    status: 'draft',
    track: 'citizen',
    createdAt: now,
    updatedAt: now,
    suggestionId: id,
  });
  row.status = 'approved';
  row.approved_poll_id = pollId;
  suggestions.set(id, row);
  return pollId;
}

export function e2eUpdatePollSuggestion(id: string, fields: FormbricksPollDraftFields): boolean {
  const row = suggestions.get(id);
  if (!row || row.status !== 'pending') return false;
  row.suggested_title = fields.headline;
  row.suggested_question = fields.question;
  row.theme_summary = fields.summary;
  suggestions.set(id, row);
  return true;
}

export function e2eUpdatePollDraft(pollId: string, fields: FormbricksPollDraftFields): boolean {
  const draft = pollDrafts.get(pollId);
  if (!draft) return false;
  const mapped = pollRowTextFromFormbricksFields(fields);
  draft.headline = mapped.formbricks_headline;
  draft.title = mapped.title;
  draft.neutralSummary = mapped.neutral_summary;
  draft.updatedAt = new Date().toISOString();
  pollDrafts.set(pollId, draft);
  return true;
}

export function e2eGetPollDraft(id: string): E2eFormbricksPollDraft | null {
  return pollDrafts.get(id) ?? null;
}

export function e2eListPollDrafts(): E2eFormbricksPollDraft[] {
  return [...pollDrafts.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function e2eCountPollDrafts(): number {
  return pollDrafts.size;
}