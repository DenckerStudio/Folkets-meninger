import { isPollChoice } from '@/lib/polls/share';
import type { PollChoice } from '@/lib/polls/types';

const STORAGE_PREFIX = 'folkets:poll-choice:';

export function readStashedPollChoice(pollId: string): PollChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(`${STORAGE_PREFIX}${pollId}`);
    return isPollChoice(value) ? value : null;
  } catch {
    return null;
  }
}

export function stashPollChoice(pollId: string, choice: PollChoice | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${STORAGE_PREFIX}${pollId}`;
    if (choice) window.sessionStorage.setItem(key, choice);
    else window.sessionStorage.removeItem(key);
  } catch {
    // sessionStorage unavailable (private mode / partitioned iframe) — ignore.
  }
}