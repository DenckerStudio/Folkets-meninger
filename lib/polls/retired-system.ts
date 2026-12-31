import { getServiceSupabase } from '@/lib/supabase';
import { isRetiredSystemSharePoll, isShareablePoll } from '@/lib/polls/share';
import type { PollRecord } from '@/lib/polls/types';

/** Legacy links show a generic notice. Never load the poll content. */
export async function getRetiredSystemPollById(pollId: string): Promise<boolean> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const { data, error } = await getServiceSupabase()
    .from('polls')
    .select('track, status')
    .eq('id', pollId)
    .eq('track', 'system')
    .in('status', ['open', 'closed'])
    .maybeSingle();
  return !error && isRetiredSystemSharePoll(data);
}

export type PublicPollPageResolution =
  | { kind: 'ballot'; poll: PollRecord }
  | { kind: 'retired' }
  | { kind: 'missing' };

/** Resolve `/del` and embed: ballot, retired system notice, or missing. */
export async function resolvePublicPollSharePage(
  pollId: string,
  loadPublic: (id: string) => Promise<PollRecord | null>,
): Promise<PublicPollPageResolution> {
  const publicPoll = await loadPublic(pollId).catch(() => null);
  if (publicPoll && isRetiredSystemSharePoll(publicPoll)) {
    return { kind: 'retired' };
  }
  if (publicPoll && isShareablePoll(publicPoll)) {
    return { kind: 'ballot', poll: publicPoll };
  }
  const retired = await getRetiredSystemPollById(pollId);
  if (retired) return { kind: 'retired' };
  return { kind: 'missing' };
}
