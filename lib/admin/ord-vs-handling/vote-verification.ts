import type { OrdVsHandlingFormPayload, OrdVsHandlingVotePosition } from '@/lib/admin/ord-vs-handling/types';
import { ORD_VS_HANDLING_VERIFIED_VOTE_POSITIONS } from '@/lib/admin/ord-vs-handling/types';

const VERIFIED_SET = new Set<string>(ORD_VS_HANDLING_VERIFIED_VOTE_POSITIONS);

/** Normaliserer n8n/manuell votering — ukjent/manglende blir «ikke verifisert», aldri gjettet. */
export function normalizeOrdVsHandlingVotePosition(raw: unknown): OrdVsHandlingVotePosition {
  if (raw === null || raw === undefined) return 'ikke_verifisert';
  const position = typeof raw === 'string' ? raw.trim() : '';
  if (!position || position === 'ikke_verifisert') return 'ikke_verifisert';
  if (VERIFIED_SET.has(position)) {
    return position as OrdVsHandlingVotePosition;
  }
  return 'ikke_verifisert';
}

export function isOrdVsHandlingVoteVerified(position: OrdVsHandlingVotePosition): boolean {
  return position !== 'ikke_verifisert';
}

/** Full validering kreves ved inntak bare når votering er merket som verifisert. */
export function ordVsHandlingIngestRequiresPassingValidation(form: OrdVsHandlingFormPayload): boolean {
  return isOrdVsHandlingVoteVerified(form.stortingetVote.position);
}

export function ordVsHandlingVotePositionLabel(position: OrdVsHandlingVotePosition): string {
  switch (position) {
    case 'for':
      return 'For';
    case 'mot':
      return 'Mot';
    case 'blank':
      return 'Blank';
    case 'ikke_tilstede':
      return 'Ikke til stede';
    case 'ikke_verifisert':
      return 'Ikke verifisert';
    default: {
      const _exhaustive: never = position;
      return _exhaustive;
    }
  }
}
