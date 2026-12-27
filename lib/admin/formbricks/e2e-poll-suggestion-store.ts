import type { FormbricksPollSuggestionRow } from '@/lib/admin/formbricks/poll-suggestions';

export type E2eFormbricksPollDraft = {
  id: string;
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

export function resetFormbricksE2ePollStore(): void {
  suggestionSeq = 1;
  pollSeq = 1;
  suggestions.clear();
  pollDrafts.clear();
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

export function e2eDismissPollSuggestion(id: string): boolean {
  const row = suggestions.get(id);
  if (!row || row.status !== 'pending') return false;
  row.status = 'dismissed';
  suggestions.set(id, row);
  return true;
}

export function e2eApprovePollSuggestion(id: string): string | null {
  const row = suggestions.get(id);
  if (!row || row.status !== 'pending') return null;
  const pollId = `e2e-fb-poll-${pollSeq++}`;
  const now = new Date().toISOString();
  pollDrafts.set(pollId, {
    id: pollId,
    title: row.suggested_title,
    neutralSummary: `${row.theme_summary}\n\nSpørsmål: ${row.suggested_question}`,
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

export function e2eGetPollDraft(id: string): E2eFormbricksPollDraft | null {
  return pollDrafts.get(id) ?? null;
}

export function e2eListPollDrafts(): E2eFormbricksPollDraft[] {
  return [...pollDrafts.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}