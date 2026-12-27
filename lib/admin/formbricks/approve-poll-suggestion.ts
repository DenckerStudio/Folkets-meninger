import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { FormbricksPollSuggestionRow } from '@/lib/admin/formbricks/poll-suggestions';

export type ApproveFormbricksPollSuggestionResult =
  | { ok: true; pollId: string }
  | { ok: false; status: number; error: string };

function buildNeutralSummary(row: FormbricksPollSuggestionRow): string {
  const parts = [row.theme_summary.trim(), `Spørsmål: ${row.suggested_question.trim()}`].filter(
    (part) => part.length > 0,
  );
  return parts.join('\n\n').slice(0, 2000);
}

export async function approveFormbricksPollSuggestion(args: {
  suggestionId: string;
  adminUserId: string;
}): Promise<ApproveFormbricksPollSuggestionResult> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const service = getServiceSupabase();
  const { data: row, error: readError } = await service
    .from('formbricks_poll_draft_suggestions')
    .select(
      'id, suggested_title, suggested_question, theme_summary, status, survey_id, survey_name',
    )
    .eq('id', args.suggestionId)
    .maybeSingle();

  if (readError) {
    logPostgrestError('[formbricks] read poll suggestion', readError);
    return { ok: false, status: 500, error: 'Kunne ikke lese forslaget' };
  }
  if (!row || row.status !== 'pending') {
    return { ok: false, status: 404, error: 'Fant ikke ventende forslag' };
  }

  const suggestion: FormbricksPollSuggestionRow = {
    id: String(row.id),
    survey_id: String(row.survey_id),
    survey_name: String(row.survey_name),
    suggested_title: String(row.suggested_title),
    suggested_question: String(row.suggested_question),
    theme_summary: String(row.theme_summary),
    response_sample_count: 0,
    status: 'pending',
    created_at: new Date().toISOString(),
  };

  const generation_metadata = {
    origin: 'formbricks',
    formbricks_suggestion_id: suggestion.id,
    survey_id: suggestion.survey_id,
    survey_name: suggestion.survey_name,
  };

  const { data: pollRow, error: insertError } = await service
    .from('polls')
    .insert({
      track: 'citizen',
      status: 'draft',
      title: suggestion.suggested_title,
      neutral_summary: buildNeutralSummary(suggestion),
      source_urls: [],
      generation_metadata,
      created_by: args.adminUserId,
    })
    .select('id')
    .single();

  if (insertError || !pollRow?.id) {
    logPostgrestError('[formbricks] insert poll draft', insertError);
    return { ok: false, status: 500, error: 'Kunne ikke opprette avstemningsutkast' };
  }

  const pollId = String(pollRow.id);
  const { error: updateError } = await service
    .from('formbricks_poll_draft_suggestions')
    .update({
      status: 'approved',
      approved_poll_id: pollId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', args.suggestionId)
    .eq('status', 'pending');

  if (updateError) {
    logPostgrestError('[formbricks] mark suggestion approved', updateError);
    return { ok: false, status: 500, error: 'Avstemningen ble opprettet, men forslaget ble ikke oppdatert' };
  }

  return { ok: true, pollId };
}

export async function dismissFormbricksPollSuggestion(
  suggestionId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('formbricks_poll_draft_suggestions')
    .update({ status: 'dismissed', updated_at: new Date().toISOString() })
    .eq('id', suggestionId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[formbricks] dismiss poll suggestion', error);
    return { ok: false, status: 500, error: 'Kunne ikke avvise forslaget' };
  }
  if (!data?.id) {
    return { ok: false, status: 404, error: 'Fant ikke ventende forslag' };
  }
  return { ok: true };
}