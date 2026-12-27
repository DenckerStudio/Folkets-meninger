import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import type { FormbricksFreeTextTheme } from '@/lib/admin/formbricks/types';

export type FormbricksPollSuggestionInput = {
  surveyId: string;
  surveyName: string;
  theme: FormbricksFreeTextTheme;
  suggestedQuestion: string;
  adminUserId: string;
  responseSampleCount: number;
};

export type FormbricksPollSuggestionRow = {
  id: string;
  survey_id: string;
  survey_name: string;
  suggested_title: string;
  suggested_question: string;
  theme_summary: string;
  response_sample_count: number;
  status: string;
  created_at: string;
};

export type FormbricksPollSuggestionResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error: string };

export async function insertFormbricksPollSuggestion(
  input: FormbricksPollSuggestionInput,
): Promise<FormbricksPollSuggestionResult> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const title = input.theme.title.trim().slice(0, 200);
  const question = input.suggestedQuestion.trim().slice(0, 280);
  if (title.length < 2 || question.length < 8) {
    return { ok: false, status: 400, error: 'Tittel og avstemningstekst må fylles ut' };
  }

  const client = getServiceSupabase();
  const { data, error } = await client
    .from('formbricks_poll_draft_suggestions')
    .insert({
      survey_id: input.surveyId,
      survey_name: input.surveyName.slice(0, 200),
      suggested_title: title,
      suggested_question: question,
      theme_summary: input.theme.summary.slice(0, 2000),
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