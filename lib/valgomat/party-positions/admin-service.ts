import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { getServiceSupabase } from '@/lib/supabase';
import type {
  ValgomatPartyPositionActionBody,
  ValgomatPartyPositionAdminAction,
  ValgomatPartyPositionListQuery,
} from '@/lib/valgomat/party-positions/admin-schema';
import {
  nextValgomatPartyPositionStatusForAction,
  shouldClearReviewFieldsOnTransition,
  validateValgomatPartyPositionStatusTransition,
} from '@/lib/valgomat/party-positions/admin-transitions';
import type { ValgomatPartyPositionStatus } from '@/lib/valgomat/party-positions/ingest-rules';
import type { ValgomatPartyPositionKildetype } from '@/lib/valgomat/party-positions/source-weight';

export type ValgomatPartyPositionAdminListItem = {
  id: string;
  parti_id: string;
  parti_label: string;
  pastand_id: string;
  pastand_tekst: string;
  stortinget_issue_id: string;
  issue_title: string | null;
  standpunkt_score: number | null;
  standpunkt_unknown: boolean;
  kildetype: ValgomatPartyPositionKildetype;
  kilde_url: string;
  sitat: string;
  kildedato: string | null;
  konfidens: number;
  status: ValgomatPartyPositionStatus;
  reviewed_at: string | null;
  created_at: string;
};

export type ValgomatPartyPositionAdminListResponse = {
  items: ValgomatPartyPositionAdminListItem[];
  total: number;
  filters: ValgomatPartyPositionListQuery;
};

type PastandJoin = {
  id: string;
  tekst: string;
  stortinget_issue_id: string;
  stortinget_issues: { title: string | null } | { title: string | null }[] | null;
};

type PositionRow = {
  id: string;
  parti_id: string;
  standpunkt_score: number | null;
  standpunkt_unknown: boolean;
  kildetype: ValgomatPartyPositionKildetype;
  kilde_url: string;
  sitat: string;
  kildedato: string | null;
  konfidens: number;
  status: ValgomatPartyPositionStatus;
  reviewed_at: string | null;
  created_at: string;
  valgomat_pastander: PastandJoin | PastandJoin[] | null;
};

function titleFromJoin(
  joined: PastandJoin['stortinget_issues'],
): string | null {
  if (!joined) return null;
  if (Array.isArray(joined)) {
    return joined[0]?.title ?? null;
  }
  return joined.title ?? null;
}

function pastandFromJoin(
  joined: PositionRow['valgomat_pastander'],
): PastandJoin | null {
  if (!joined) return null;
  if (Array.isArray(joined)) return joined[0] ?? null;
  return joined;
}

function rowMatchesQuery(row: ValgomatPartyPositionAdminListItem, q: string): boolean {
  const needle = q.toLowerCase();
  return (
    row.pastand_tekst.toLowerCase().includes(needle) ||
    row.stortinget_issue_id.toLowerCase().includes(needle) ||
    (row.issue_title?.toLowerCase().includes(needle) ?? false)
  );
}

export async function listValgomatPartyPositionsForAdmin(
  query: ValgomatPartyPositionListQuery,
): Promise<
  | { ok: true; payload: ValgomatPartyPositionAdminListResponse }
  | { ok: false; error: string; status: number }
> {
  const service = getServiceSupabase();
  let request = service
    .from('valgomat_party_positions')
    .select(
      `
        id,
        parti_id,
        standpunkt_score,
        standpunkt_unknown,
        kildetype,
        kilde_url,
        sitat,
        kildedato,
        konfidens,
        status,
        reviewed_at,
        created_at,
        valgomat_pastander!inner (
          id,
          tekst,
          stortinget_issue_id,
          stortinget_issues ( title )
        )
      `,
      { count: 'exact' },
    )
    .eq('status', query.status)
    .order('created_at', { ascending: false })
    .limit(query.limit);

  if (query.parti_id) {
    request = request.eq('parti_id', query.parti_id);
  }

  const { data, error, count } = await request;

  if (error) {
    logPostgrestError('[valgomat/admin/party-positions] list', error);
    return { ok: false, error: 'Kunne ikke hente partistandpunkt', status: 500 };
  }

  const rows = (data ?? []) as PositionRow[];
  let items: ValgomatPartyPositionAdminListItem[] = rows
    .map((row) => {
      const pastand = pastandFromJoin(row.valgomat_pastander);
      if (!pastand) return null;
      return {
        id: row.id,
        parti_id: row.parti_id,
        parti_label: PARTY_LABELS[row.parti_id] ?? row.parti_id,
        pastand_id: pastand.id,
        pastand_tekst: pastand.tekst,
        stortinget_issue_id: pastand.stortinget_issue_id,
        issue_title: titleFromJoin(pastand.stortinget_issues),
        standpunkt_score: row.standpunkt_score,
        standpunkt_unknown: row.standpunkt_unknown,
        kildetype: row.kildetype,
        kilde_url: row.kilde_url,
        sitat: row.sitat,
        kildedato: row.kildedato,
        konfidens: row.konfidens,
        status: row.status,
        reviewed_at: row.reviewed_at,
        created_at: row.created_at,
      };
    })
    .filter((row): row is ValgomatPartyPositionAdminListItem => row !== null);

  if (query.q) {
    items = items.filter((row) => rowMatchesQuery(row, query.q!));
  }

  return {
    ok: true,
    payload: {
      items,
      total: query.q ? items.length : (count ?? items.length),
      filters: query,
    },
  };
}

export type ApplyValgomatPartyPositionAdminActionResult =
  | { ok: true; status: ValgomatPartyPositionStatus }
  | {
      ok: false;
      code: 'not_found' | 'validation' | 'conflict' | 'db_error';
      message: string;
    };

export async function applyValgomatPartyPositionAdminAction(
  positionId: string,
  action: ValgomatPartyPositionAdminAction,
  actorUserId: string,
  _body: ValgomatPartyPositionActionBody,
): Promise<ApplyValgomatPartyPositionAdminActionResult> {
  const id = positionId.trim();
  if (!id) {
    return { ok: false, code: 'validation', message: 'Mangler id' };
  }

  const service = getServiceSupabase();
  const { data: existing, error: loadError } = await service
    .from('valgomat_party_positions')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();

  if (loadError) {
    logPostgrestError('[valgomat/admin/party-positions] load', loadError);
    return { ok: false, code: 'db_error', message: 'Kunne ikke hente rad' };
  }
  if (!existing) {
    return { ok: false, code: 'not_found', message: 'Partistandpunktet finnes ikke' };
  }

  const current = existing.status as ValgomatPartyPositionStatus;
  const transitionError = validateValgomatPartyPositionStatusTransition(current, action);
  if (transitionError) {
    return { ok: false, code: 'validation', message: transitionError };
  }

  const nextStatus = nextValgomatPartyPositionStatusForAction(action);
  const reviewedAt = new Date().toISOString();
  const updatePayload = shouldClearReviewFieldsOnTransition(action)
    ? {
        status: nextStatus,
        reviewed_by: null,
        reviewed_at: null,
      }
    : {
        status: nextStatus,
        reviewed_by: actorUserId,
        reviewed_at: reviewedAt,
      };

  let updateRequest = service.from('valgomat_party_positions').update(updatePayload).eq('id', id);

  if (action === 'godkjenn' || action === 'avvis') {
    updateRequest = updateRequest.eq('status', 'utkast');
  } else {
    updateRequest = updateRequest.in('status', ['godkjent', 'avvist']);
  }

  const { data: updated, error: updateError } = await updateRequest
    .select('id, status')
    .maybeSingle();

  if (updateError) {
    logPostgrestError('[valgomat/admin/party-positions] update', updateError);
    return { ok: false, code: 'db_error', message: 'Kunne ikke oppdatere status' };
  }

  if (!updated) {
    return {
      ok: false,
      code: 'conflict',
      message: 'Status ble endret av noen andre — last listen på nytt.',
    };
  }

  return { ok: true, status: updated.status as ValgomatPartyPositionStatus };
}