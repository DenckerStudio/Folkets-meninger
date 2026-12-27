import 'server-only';

import { mapFormbricksRpcError } from '@/lib/admin/formbricks/rpc-errors';
import {
  e2eApprovePollSuggestion,
  e2eDismissPollSuggestion,
  e2eUpdatePollSuggestion,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import type { FormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';

export type ApproveFormbricksPollSuggestionResult =
  | { ok: true; pollId: string }
  | { ok: false; status: number; error: string };

export async function approveFormbricksPollSuggestion(args: {
  suggestionId: string;
  adminUserId: string;
}): Promise<ApproveFormbricksPollSuggestionResult> {
  if (isFormbricksE2eMode()) {
    try {
      const pollId = await e2eApprovePollSuggestion(args.suggestionId);
      if (!pollId) {
        return { ok: false, status: 409, error: 'Forslaget er allerede behandlet' };
      }
      return { ok: true, pollId };
    } catch {
      return { ok: false, status: 500, error: 'Kunne ikke opprette avstemningsutkast' };
    }
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const service = getServiceSupabase();
  const { data, error } = await service.rpc('formbricks_approve_poll_suggestion', {
    p_suggestion_id: args.suggestionId,
    p_admin_user_id: args.adminUserId,
  });

  if (error) {
    logPostgrestError('[formbricks] approve rpc', error);
    const mapped = mapFormbricksRpcError(error);
    return { ok: false, status: mapped.status, error: mapped.error };
  }
  if (typeof data !== 'string' || !data) {
    return { ok: false, status: 500, error: 'Kunne ikke opprette avstemningsutkast' };
  }
  return { ok: true, pollId: data };
}

export async function dismissFormbricksPollSuggestion(
  suggestionId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (isFormbricksE2eMode()) {
    const ok = await e2eDismissPollSuggestion(suggestionId);
    if (!ok) {
      return { ok: false, status: 409, error: 'Forslaget er allerede behandlet' };
    }
    return { ok: true };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const service = getServiceSupabase();
  const { error } = await service.rpc('formbricks_dismiss_poll_suggestion', {
    p_suggestion_id: suggestionId,
  });

  if (error) {
    logPostgrestError('[formbricks] dismiss rpc', error);
    const mapped = mapFormbricksRpcError(error);
    return { ok: false, status: mapped.status, error: mapped.error };
  }
  return { ok: true };
}

export async function updateFormbricksPollSuggestion(
  suggestionId: string,
  fields: FormbricksPollDraftFields,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (isFormbricksE2eMode()) {
    const ok = e2eUpdatePollSuggestion(suggestionId, fields);
    if (!ok) {
      return { ok: false, status: 409, error: 'Forslaget er allerede behandlet' };
    }
    return { ok: true };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const service = getServiceSupabase();
  const { error } = await service.rpc('formbricks_update_poll_suggestion', {
    p_suggestion_id: suggestionId,
    p_suggested_title: fields.headline,
    p_suggested_question: fields.question,
    p_theme_summary: fields.summary,
  });

  if (error) {
    logPostgrestError('[formbricks] update suggestion rpc', error);
    const mapped = mapFormbricksRpcError(error);
    return { ok: false, status: mapped.status, error: mapped.error };
  }
  return { ok: true };
}