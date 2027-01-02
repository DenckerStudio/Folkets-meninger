import 'server-only';

import {
  e2eFindPendingPollSuggestionBySurveyId,
  e2eGetPollSuggestion,
  e2eInsertPollSuggestion,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { validateFormbricksPollQuestionLength } from '@/lib/admin/formbricks/poll-question-limits';
import type {
  FormbricksPollSuggestionInput,
  FormbricksPollSuggestionResult,
  FormbricksPollSuggestionRow,
} from '@/lib/admin/formbricks/poll-suggestion-types';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { htmlToPlainText } from '@/lib/html-document';
import { getServiceSupabase } from '@/lib/supabase';

function plainThemeField(value: string): string {
  return htmlToPlainText(value).trim() || value.trim();
}

export async function findPendingFormbricksPollSuggestionBySurveyId(
  surveyId: string,
): Promise<string | null> {
  const trimmed = surveyId.trim();
  if (!trimmed) return null;

  if (isFormbricksE2eMode()) {
    return e2eFindPendingPollSuggestionBySurveyId(trimmed);
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return null;
  }

  const client = getServiceSupabase();
  const { data, error } = await client
    .from('formbricks_poll_draft_suggestions')
    .select('id')
    .eq('survey_id', trimmed)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.id) return null;
  return String(data.id);
}

export async function insertFormbricksPollSuggestion(
  input: FormbricksPollSuggestionInput,
): Promise<FormbricksPollSuggestionResult> {
  const title = plainThemeField(input.theme.title).slice(0, 200);
  const question = plainThemeField(input.suggestedQuestion);
  const summary = plainThemeField(input.theme.summary).slice(0, 2000);

  if (title.length < 2) {
    return { ok: false, status: 400, error: 'Tittel må fylles ut' };
  }
  const questionCheck = validateFormbricksPollQuestionLength(question);
  if (!questionCheck.ok) {
    return { ok: false, status: 400, error: questionCheck.error };
  }
  if (summary.length < 10) {
    return { ok: false, status: 400, error: 'Sammendrag må fylles ut' };
  }

  const normalizedQuestion = question.trim();

  if (isFormbricksE2eMode()) {
    const id = e2eInsertPollSuggestion({
      surveyId: input.surveyId,
      surveyName: input.surveyName.slice(0, 200),
      suggestedTitle: title,
      suggestedQuestion: normalizedQuestion,
      themeSummary: summary,
      responseSampleCount: Math.max(0, input.responseSampleCount),
    });
    return { ok: true, id };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const client = getServiceSupabase();
  const { data, error } = await client
    .from('formbricks_poll_draft_suggestions')
    .insert({
      survey_id: input.surveyId,
      survey_name: input.surveyName.slice(0, 200),
      suggested_title: title,
      suggested_question: normalizedQuestion,
      theme_summary: summary,
      response_sample_count: Math.max(0, input.responseSampleCount),
      created_by: input.adminUserId,
      status: 'pending',
    })
    .select('id')
    .single();

  if (error || !data?.id) {
    return { ok: false, status: 500, error: 'Kunne ikke lagre avstemningsutkast' };
  }

  return { ok: true, id: String(data.id) };
}

export async function listPendingFormbricksPollSuggestionsDb(
  limit: number,
  options?: { throwOnReadError?: boolean },
): Promise<FormbricksPollSuggestionRow[]> {
  const client = getServiceSupabase();
  const { data, error } = await client
    .from('formbricks_poll_draft_suggestions')
    .select(
      'id, survey_id, survey_name, suggested_title, suggested_question, theme_summary, response_sample_count, status, created_at',
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    logPostgrestError('[formbricks] list poll suggestions', error);
    if (options?.throwOnReadError) throw error;
    return [];
  }

  return (data ?? []) as FormbricksPollSuggestionRow[];
}

export async function getFormbricksPollSuggestionById(
  id: string,
): Promise<FormbricksPollSuggestionRow | null> {
  if (isFormbricksE2eMode()) {
    const row = e2eGetPollSuggestion(id);
    if (!row || row.status !== 'pending') return null;
    return {
      id: row.id,
      survey_id: row.survey_id,
      survey_name: row.survey_name,
      suggested_title: row.suggested_title,
      suggested_question: row.suggested_question,
      theme_summary: row.theme_summary,
      response_sample_count: row.response_sample_count,
      status: row.status,
      created_at: row.created_at,
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null;

  const client = getServiceSupabase();
  const { data, error } = await client
    .from('formbricks_poll_draft_suggestions')
    .select(
      'id, survey_id, survey_name, suggested_title, suggested_question, theme_summary, response_sample_count, status, created_at',
    )
    .eq('id', id)
    .eq('status', 'pending')
    .maybeSingle();

  if (error) {
    logPostgrestError('[formbricks] get poll suggestion', error);
    return null;
  }
  return (data as FormbricksPollSuggestionRow | null) ?? null;
}