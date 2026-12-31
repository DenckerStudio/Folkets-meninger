import { isPollVotingOpen } from '@/lib/polls/format';
import type { PollRecord } from '@/lib/polls/types';

export type AvstemningListSection = 'open' | 'action' | 'closed';

export type GroupedAvstemningPolls = {
  open: PollRecord[];
  actions: PollRecord[];
  closed: PollRecord[];
};

/**
 * Aksjonsavstemninger merkes i `generation_metadata` når aksjonsfangst kobler poll
 * (jf. action_clusters.poll_id). Ingen egen polls-kolonne i dag.
 */
export function isAvstemningActionPoll(
  poll: Pick<PollRecord, 'generationMetadata'>,
): boolean {
  const meta = poll.generationMetadata;
  if (!meta) return false;
  if (meta.origin === 'action_capture') return true;
  if (typeof meta.action_key === 'string' && meta.action_key.trim().length > 0) {
    return true;
  }
  return false;
}

export function avstemningListSectionForPoll(
  poll: PollRecord,
  now = Date.now(),
): AvstemningListSection {
  if (isAvstemningActionPoll(poll)) return 'action';
  if (isPollVotingOpen(poll, now)) return 'open';
  return 'closed';
}

/** Bevarer rekkefølgen fra inndata innen hver seksjon. */
export function groupAvstemningPolls(
  polls: PollRecord[],
  now = Date.now(),
): GroupedAvstemningPolls {
  const open: PollRecord[] = [];
  const actions: PollRecord[] = [];
  const closed: PollRecord[] = [];

  for (const poll of polls) {
    const section = avstemningListSectionForPoll(poll, now);
    switch (section) {
      case 'open':
        open.push(poll);
        break;
      case 'action':
        actions.push(poll);
        break;
      case 'closed':
        closed.push(poll);
        break;
      default: {
        const _exhaustive: never = section;
        return _exhaustive;
      }
    }
  }

  return { open, actions, closed };
}