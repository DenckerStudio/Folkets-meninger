import type { PollChoice, PollStatus, PollTrack } from '@/lib/polls/types';
import { POLL_BALLOT_BUTTON_ORDER, pollChoiceLabel } from '@/lib/polls/ballot-buttons';

/** Button order on ballots: Nei / Blank / Ja (Reels colors). Sak ballots stay For/Mot/Avstår. */
export const POLL_BALLOT_CHOICES: PollChoice[] = POLL_BALLOT_BUTTON_ORDER;

export { pollChoiceLabel };

export const SYSTEM_REEL_DISCLAIMER =
  'Redaksjonelt spørsmål godkjent av admin. Ikke en offisiell Stortinget-avstemning.';

export function pollTrackLabel(track: PollTrack): string {
  switch (track) {
    case 'stortinget':
      return 'Stortinget';
    case 'citizen':
      return 'Brukerforslag';
    case 'system':
      return 'Avstemning';
    default: {
      const _exhaustive: never = track;
      return _exhaustive;
    }
  }
}

export function pollStatusLabel(status: PollStatus): string {
  switch (status) {
    case 'draft':
      return 'Utkast';
    case 'open':
      return 'Åpen';
    case 'closed':
      return 'Stengt';
    case 'archived':
      return 'Arkivert';
    case 'utløpt':
      return 'Utløpt';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}
