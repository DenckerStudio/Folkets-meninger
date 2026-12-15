import type { ValgomatPartyPositionKildetype } from '@/lib/valgomat/party-positions/source-weight';
import type { ValgomatPartyPositionStatus } from '@/lib/valgomat/party-positions/ingest-rules';
import { valgomatPartyPositionSourceWeight } from '@/lib/valgomat/party-positions/source-weight';

export const VALGOMAT_PARTY_POSITION_STATUS_LABELS: Record<
  ValgomatPartyPositionStatus,
  string
> = {
  utkast: 'Utkast',
  godkjent: 'Godkjent',
  avvist: 'Avvist',
};

export const VALGOMAT_PARTY_POSITION_KILDE_TYPE_LABELS: Record<
  ValgomatPartyPositionKildetype,
  string
> = {
  votering: 'Votering',
  innstilling_merknad: 'Innstilling / merknad',
  program: 'Partiprogram',
  horingssvar: 'Høringssvar',
};

const STANDPUNKT_SCORE_LABELS: Record<-2 | -1 | 0 | 1 | 2, string> = {
  [-2]: 'Sterkt imot påstanden (−2)',
  [-1]: 'Imot påstanden (−1)',
  0: 'Nøytral (0)',
  1: 'For påstanden (+1)',
  2: 'Sterkt for påstanden (+2)',
};

export function formatValgomatPartyStandpunktLabel(input: {
  standpunkt_score: number | null;
  standpunkt_unknown: boolean;
}): string {
  if (input.standpunkt_unknown || input.standpunkt_score === null) {
    return 'Ukjent standpunkt';
  }
  const score = input.standpunkt_score;
  if (score === -2 || score === -1 || score === 0 || score === 1 || score === 2) {
    return STANDPUNKT_SCORE_LABELS[score];
  }
  return `Standpunkt ${score}`;
}

export function formatValgomatKildevektLabel(
  kildetype: ValgomatPartyPositionKildetype,
): string {
  const weight = valgomatPartyPositionSourceWeight(kildetype);
  return weight.toFixed(2).replace(/\.?0+$/, '');
}