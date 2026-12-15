import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  standpunktToDbColumns,
  type ValgomatPartyPositionIngestRow,
} from '@/lib/valgomat/party-positions/ops-schema';
import {
  rejectMediaOrUnknownKildetype,
  shouldSkipFinalizedStatus,
  validateQuoteInSource,
  type IngestRejectCode,
  type ValgomatPartyPositionStatus,
} from '@/lib/valgomat/party-positions/ingest-rules';
import type { ValgomatPartyPositionKildetype } from '@/lib/valgomat/party-positions/source-weight';
import type { ValgomatPastanderOpsListQuery } from '@/lib/valgomat/party-positions/pastander-ops-schema';

export type ValgomatPastandListItem = {
  pastand_id: string;
  tekst: string;
  stortinget_issue_id: string;
};

export type ValgomatPastanderOpsListPayload = {
  items: ValgomatPastandListItem[];
  total: number;
  limit: number;
  offset: number;
};

function mapPastandRows(
  data: Array<{ id: string; tekst: string; stortinget_issue_id: string }> | null,
): ValgomatPastandListItem[] {
  return (data ?? []).map((row) => ({
    pastand_id: row.id as string,
    tekst: row.tekst as string,
    stortinget_issue_id: row.stortinget_issue_id as string,
  }));
}

export type PartyPositionIngestRowResult =
  | {
      index: number;
      outcome: 'stored';
      id: string;
    }
  | {
      index: number;
      outcome: 'updated';
      id: string;
    }
  | {
      index: number;
      outcome: 'skipped';
      code: 'skipped_finalized';
      reason: string;
      id: string;
    }
  | {
      index: number;
      outcome: 'rejected';
      code: IngestRejectCode;
      reason: string;
    };

type ExistingRow = {
  id: string;
  status: ValgomatPartyPositionStatus;
};

export async function listActiveValgomatPastanderForIssue(
  stortingetIssueId: string,
): Promise<
  { ok: true; items: ValgomatPastandListItem[] } | { ok: false; error: string; status: number }
> {
  const id = stortingetIssueId.trim();
  if (!id) {
    return { ok: false, error: 'stortinget_issue_id er påkrevd', status: 400 };
  }

  const result = await listValgomatPastanderForOps({
    stortinget_issue_id: id,
    limit: 200,
    offset: 0,
  });
  if (!result.ok) {
    return result;
  }

  return { ok: true, items: result.payload.items };
}

export async function listValgomatPastanderForOps(
  query: ValgomatPastanderOpsListQuery,
): Promise<
  | { ok: true; payload: ValgomatPastanderOpsListPayload }
  | { ok: false; error: string; status: number }
> {
  const service = getServiceSupabase();
  let request = service
    .from('valgomat_pastander')
    .select('id, tekst, stortinget_issue_id', { count: 'exact' })
    .eq('aktiv', true)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (query.stortinget_issue_id) {
    request = request.eq('stortinget_issue_id', query.stortinget_issue_id);
  } else {
    request = request.range(query.offset, query.offset + query.limit - 1);
  }

  const { data, error, count } = await request;

  if (error) {
    logPostgrestError('[valgomat/pastander] ops list', error);
    return { ok: false, error: 'Kunne ikke hente påstander', status: 500 };
  }

  const items = mapPastandRows(data as Array<{ id: string; tekst: string; stortinget_issue_id: string }>);
  const total = count ?? items.length;

  return {
    ok: true,
    payload: {
      items,
      total,
      limit: query.stortinget_issue_id ? items.length : query.limit,
      offset: query.stortinget_issue_id ? 0 : query.offset,
    },
  };
}

async function findExistingPosition(
  row: ValgomatPartyPositionIngestRow,
): Promise<ExistingRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('valgomat_party_positions')
    .select('id, status')
    .eq('parti_id', row.parti_id)
    .eq('pastand_id', row.pastand_id)
    .eq('kilde_url', row.kilde_url)
    .maybeSingle();

  if (error) {
    logPostgrestError('[valgomat/party-positions] lookup', error);
    throw new Error(error.message);
  }

  if (!data) return null;
  return { id: data.id as string, status: data.status as ValgomatPartyPositionStatus };
}

function rowToInsertPayload(
  row: ValgomatPartyPositionIngestRow,
  kildetype: ValgomatPartyPositionKildetype,
) {
  const standpunkt = standpunktToDbColumns(row.standpunkt);
  return {
    parti_id: row.parti_id,
    pastand_id: row.pastand_id,
    ...standpunkt,
    kildetype,
    kilde_url: row.kilde_url,
    sitat: row.sitat,
    kildedato: row.dato ?? null,
    konfidens: row.konfidens,
    status: 'utkast' as const,
  };
}

export async function ingestValgomatPartyPositionRow(
  index: number,
  row: ValgomatPartyPositionIngestRow,
): Promise<PartyPositionIngestRowResult> {
  const kildetypeCheck = rejectMediaOrUnknownKildetype(row.kildetype);
  if (!kildetypeCheck.ok) {
    return {
      index,
      outcome: 'rejected',
      code: kildetypeCheck.code,
      reason: kildetypeCheck.reason,
    };
  }

  const quoteCheck = validateQuoteInSource(row);
  if (!quoteCheck.ok) {
    return {
      index,
      outcome: 'rejected',
      code: quoteCheck.code,
      reason: quoteCheck.reason,
    };
  }

  let existing: ExistingRow | null;
  try {
    existing = await findExistingPosition(row);
  } catch {
    return {
      index,
      outcome: 'rejected',
      code: 'persist_failed',
      reason: 'Kunne ikke slå opp eksisterende rad',
    };
  }

  if (existing && shouldSkipFinalizedStatus(existing.status)) {
    const label = existing.status === 'godkjent' ? 'godkjent' : 'avvist';
    return {
      index,
      outcome: 'skipped',
      code: 'skipped_finalized',
      reason: `Eksisterende rad er ${label} og kan ikke overskrives`,
      id: existing.id,
    };
  }

  const kildetype = row.kildetype as ValgomatPartyPositionKildetype;
  const payload = rowToInsertPayload(row, kildetype);
  const service = getServiceSupabase();

  if (existing) {
    const { data, error } = await service
      .from('valgomat_party_positions')
      .update(payload)
      .eq('id', existing.id)
      .eq('status', 'utkast')
      .select('id')
      .maybeSingle();

    if (error) {
      logPostgrestError('[valgomat/party-positions] update', error);
      return {
        index,
        outcome: 'rejected',
        code: 'persist_failed',
        reason: 'Kunne ikke oppdatere utkast',
      };
    }

    if (!data?.id) {
      return {
        index,
        outcome: 'skipped',
        code: 'skipped_finalized',
        reason: 'Rad ble ikke oppdatert (status er ikke lenger utkast)',
        id: existing.id,
      };
    }

    return { index, outcome: 'updated', id: data.id as string };
  }

  const { data, error } = await service
    .from('valgomat_party_positions')
    .insert(payload)
    .select('id')
    .single();

  if (error) {
    logPostgrestError('[valgomat/party-positions] insert', error);
    return {
      index,
      outcome: 'rejected',
      code: 'persist_failed',
      reason: 'Kunne ikke lagre utkast',
    };
  }

  return { index, outcome: 'stored', id: data.id as string };
}

export async function ingestValgomatPartyPositionsBatch(
  rows: ValgomatPartyPositionIngestRow[],
): Promise<PartyPositionIngestRowResult[]> {
  const results: PartyPositionIngestRowResult[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) continue;
    results.push(await ingestValgomatPartyPositionRow(index, row));
  }
  return results;
}