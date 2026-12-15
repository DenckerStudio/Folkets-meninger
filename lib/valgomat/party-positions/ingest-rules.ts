import { valgomatQuoteFoundInSourceText } from '@/lib/valgomat/party-positions/quote-in-source';
import type { ValgomatPartyPositionIngestRow } from '@/lib/valgomat/party-positions/ops-schema';
import {
  VALGOMAT_PARTY_POSITION_KILDE_TYPES,
  type ValgomatPartyPositionKildetype,
} from '@/lib/valgomat/party-positions/source-weight';

export type ValgomatPartyPositionStatus = 'utkast' | 'godkjent' | 'avvist';

export type IngestRejectCode =
  | 'invalid_kildetype'
  | 'quote_not_in_source'
  | 'persist_failed'
  | 'skipped_finalized';

export function isAllowedKildetype(value: string): value is ValgomatPartyPositionKildetype {
  return (VALGOMAT_PARTY_POSITION_KILDE_TYPES as readonly string[]).includes(value);
}

export function rejectMediaOrUnknownKildetype(
  raw: string,
): { ok: true } | { ok: false; code: IngestRejectCode; reason: string } {
  if (raw === 'media') {
    return {
      ok: false,
      code: 'invalid_kildetype',
      reason: 'Kildetype «media» er ikke tillatt for partistandpunkt',
    };
  }
  if (!isAllowedKildetype(raw)) {
    return {
      ok: false,
      code: 'invalid_kildetype',
      reason: `Ukjent kildetype: ${raw}`,
    };
  }
  return { ok: true };
}

export function validateQuoteInSource(
  row: Pick<ValgomatPartyPositionIngestRow, 'sitat' | 'kildetekst'>,
): { ok: true } | { ok: false; code: IngestRejectCode; reason: string } {
  if (!valgomatQuoteFoundInSourceText(row.sitat, row.kildetekst)) {
    return {
      ok: false,
      code: 'quote_not_in_source',
      reason: 'Sitatet finnes ikke ordrett i kildeteksten etter normalisering',
    };
  }
  return { ok: true };
}

export function shouldSkipFinalizedStatus(
  status: ValgomatPartyPositionStatus | null | undefined,
): status is 'godkjent' | 'avvist' {
  return status === 'godkjent' || status === 'avvist';
}