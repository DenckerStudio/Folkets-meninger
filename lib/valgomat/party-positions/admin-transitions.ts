import type { ValgomatPartyPositionAdminAction } from '@/lib/valgomat/party-positions/admin-schema';
import type { ValgomatPartyPositionStatus } from '@/lib/valgomat/party-positions/ingest-rules';

export function validateValgomatPartyPositionStatusTransition(
  current: ValgomatPartyPositionStatus,
  action: ValgomatPartyPositionAdminAction,
): string | null {
  switch (action) {
    case 'godkjenn':
      if (current !== 'utkast') {
        return 'Kun utkast kan godkjennes.';
      }
      return null;
    case 'avvis':
      if (current !== 'utkast') {
        return 'Kun utkast kan avvises.';
      }
      return null;
    case 'tilbakestill_utkast':
      if (current !== 'godkjent' && current !== 'avvist') {
        return 'Kun godkjente eller avviste rader kan settes tilbake til utkast.';
      }
      return null;
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

export function nextValgomatPartyPositionStatusForAction(
  action: ValgomatPartyPositionAdminAction,
): ValgomatPartyPositionStatus {
  switch (action) {
    case 'godkjenn':
      return 'godkjent';
    case 'avvis':
      return 'avvist';
    case 'tilbakestill_utkast':
      return 'utkast';
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

export function shouldClearReviewFieldsOnTransition(
  action: ValgomatPartyPositionAdminAction,
): boolean {
  return action === 'tilbakestill_utkast';
}