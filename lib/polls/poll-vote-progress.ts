import { formatStemmerCount } from '@/lib/norwegian-plural';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import { publicAggregateMeetsThreshold } from '@/lib/public-aggregate/threshold';

export type PollVoteProgressPhase = 'revealed' | 'open_below' | 'closed_below';

export function pollVoteProgressPhase(total: number, votingOpen: boolean): PollVoteProgressPhase {
  if (publicAggregateMeetsThreshold(total)) return 'revealed';
  return votingOpen ? 'open_below' : 'closed_below';
}

/** Brukervendt tekst for stemmetall / fremdrift mot offentlig fordeling. */
export function pollVoteProgressMessage(total: number, votingOpen: boolean): string {
  const phase = pollVoteProgressPhase(total, votingOpen);
  if (phase === 'revealed') {
    return formatStemmerCount(total);
  }
  if (phase === 'closed_below') {
    return 'For få stemte til at fordelingen vises.';
  }
  const count = Math.max(0, Math.floor(total));
  if (count === 0) {
    return 'Bli den første til å stemme';
  }
  return `${count} av ${MIN_PUBLIC_AGGREGATE_N} stemmer før resultatet vises`;
}

/** Antall fylte segmenter i den diskrete fremdriftsindikatoren (0 … MIN). */
export function pollVoteProgressFilledSegments(total: number): number {
  const count = Math.max(0, Math.floor(total));
  return Math.min(MIN_PUBLIC_AGGREGATE_N, count);
}

export function pollVoteProgressMaxSegments(): number {
  return MIN_PUBLIC_AGGREGATE_N;
}