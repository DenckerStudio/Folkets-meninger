import 'server-only';

import type { FormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { pollRowTextFromFormbricksFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { e2eGetPollDraft, e2eUpdatePollDraft } from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { getPollById } from '@/lib/polls/service';
import { getServiceSupabase } from '@/lib/supabase';

export type UpdateCitizenPollDraftResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

function isFormbricksCitizenDraft(poll: Awaited<ReturnType<typeof getPollById>>): boolean {
  if (!poll) return false;
  if (poll.track !== 'citizen' || poll.status !== 'draft') return false;
  return poll.generationMetadata?.origin === 'formbricks';
}

export async function updateCitizenPollDraftText(
  pollId: string,
  fields: FormbricksPollDraftFields,
): Promise<UpdateCitizenPollDraftResult> {
  if (isFormbricksE2eMode()) {
    if (!e2eGetPollDraft(pollId)) {
      return { ok: false, status: 404, error: 'Fant ikke redigerbart utkast' };
    }
    const ok = e2eUpdatePollDraft(pollId, fields);
    if (!ok) {
      return { ok: false, status: 409, error: 'Utkastet kan ikke lenger redigeres' };
    }
    return { ok: true };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { ok: false, status: 503, error: 'SUPABASE_SERVICE_ROLE_KEY mangler' };
  }

  const poll = await getPollById(pollId);
  if (!isFormbricksCitizenDraft(poll)) {
    return { ok: false, status: 404, error: 'Fant ikke redigerbart utkast' };
  }

  const mapped = pollRowTextFromFormbricksFields(fields);
  const service = getServiceSupabase();
  const metadata = {
    ...poll!.generationMetadata,
    formbricks_headline: mapped.formbricks_headline,
  };

  const { data, error } = await service
    .from('polls')
    .update({
      title: mapped.title,
      neutral_summary: mapped.neutral_summary,
      generation_metadata: metadata,
      updated_at: new Date().toISOString(),
    })
    .eq('id', pollId)
    .eq('status', 'draft')
    .eq('track', 'citizen')
    .select('id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[polls] update citizen draft', error);
    return { ok: false, status: 500, error: 'Kunne ikke lagre utkastet' };
  }
  if (!data?.id) {
    return { ok: false, status: 409, error: 'Utkastet kan ikke lenger redigeres' };
  }
  return { ok: true };
}