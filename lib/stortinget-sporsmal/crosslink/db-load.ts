import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizePollIssueId } from '@/lib/polls/already-exists';
import { emnerFromSporsmalDbJson, emnerFromIssueRow } from '@/lib/stortinget-sporsmal/crosslink/emner';
import { pickRelatedSporsmalForIssue } from '@/lib/stortinget-sporsmal/crosslink/link';
import type {
  IssueCrosslinkContext,
  RelatedSporsmalForIssue,
  SporsmalCrosslinkRow,
} from '@/lib/stortinget-sporsmal/crosslink/types';

const SPORSMAL_CROSSLINK_SELECT =
  'id, title, status, sporsmal_type, datert_dato, besvart_dato, sporsmal_fra_id, sporsmal_fra_navn, sporsmal_til_id, sporsmal_til_navn, besvart_av_id, besvart_av_navn, related_issue_ids, emner';

type SporsmalDbRow = {
  id: number | string;
  title: string;
  status: string | null;
  sporsmal_type: string;
  datert_dato: string | null;
  besvart_dato: string | null;
  sporsmal_fra_id: string | null;
  sporsmal_fra_navn: string | null;
  sporsmal_til_id: string | null;
  sporsmal_til_navn: string | null;
  besvart_av_id: string | null;
  besvart_av_navn: string | null;
  related_issue_ids: string[] | null;
  emner: unknown;
};

function mapSporsmalCrosslinkRow(row: SporsmalDbRow): SporsmalCrosslinkRow {
  return {
    id: String(row.id),
    title: row.title.trim(),
    status: row.status,
    sporsmalType: row.sporsmal_type,
    datertDato: row.datert_dato,
    besvartDato: row.besvart_dato,
    sporsmalFraId: row.sporsmal_fra_id,
    sporsmalFraNavn: row.sporsmal_fra_navn,
    sporsmalTilId: row.sporsmal_til_id,
    sporsmalTilNavn: row.sporsmal_til_navn,
    besvartAvId: row.besvart_av_id,
    besvartAvNavn: row.besvart_av_navn,
    relatedIssueIds: (row.related_issue_ids ?? []).map(String),
    emner: emnerFromSporsmalDbJson(row.emner),
  };
}

function dedupeSporsmalRows(rows: SporsmalCrosslinkRow[]): SporsmalCrosslinkRow[] {
  const byId = new Map<string, SporsmalCrosslinkRow>();
  for (const row of rows) {
    byId.set(row.id, row);
  }
  return [...byId.values()];
}

export async function loadSporsmalCrosslinkRowsForPolitician(
  supabase: SupabaseClient,
  politicianId: string,
  limit = 80,
): Promise<SporsmalCrosslinkRow[]> {
  const id = politicianId.trim();
  if (!id) return [];

  const { data, error } = await supabase
    .from('stortinget_sporsmal')
    .select(SPORSMAL_CROSSLINK_SELECT)
    .or(`sporsmal_fra_id.eq.${id},besvart_av_id.eq.${id},sporsmal_til_id.eq.${id}`)
    .order('datert_dato', { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error || !data) return [];
  return (data as SporsmalDbRow[]).map(mapSporsmalCrosslinkRow);
}

export async function loadIssueEmnerContexts(
  supabase: SupabaseClient,
  issueIds: string[],
): Promise<IssueCrosslinkContext[]> {
  const normalized = [...new Set(issueIds.map((id) => normalizePollIssueId(id)).filter(Boolean))] as string[];
  if (normalized.length === 0) return [];

  const { data, error } = await supabase
    .from('stortinget_issues')
    .select('id, emner:detail_json->emne_liste')
    .in('id', normalized);

  if (error || !data) {
    return normalized.map((issueId) => ({ issueId, emner: [] }));
  }

  const byId = new Map<string, IssueCrosslinkContext>();
  for (const row of data as Array<{ id: string; emner?: unknown }>) {
    byId.set(row.id, { issueId: row.id, emner: emnerFromIssueRow({ emner: row.emner }) });
  }

  return normalized.map((issueId) => byId.get(issueId) ?? { issueId, emner: [] });
}

async function loadSporsmalPoolForIssue(
  supabase: SupabaseClient,
  issueId: string,
): Promise<SporsmalCrosslinkRow[]> {
  const normalizedId = normalizePollIssueId(issueId);
  if (!normalizedId) return [];

  const [relatedRes, emnerPoolRes] = await Promise.all([
    supabase
      .from('stortinget_sporsmal')
      .select(SPORSMAL_CROSSLINK_SELECT)
      .contains('related_issue_ids', [normalizedId])
      .order('datert_dato', { ascending: false, nullsFirst: false })
      .limit(24),
    supabase
      .from('stortinget_sporsmal')
      .select(SPORSMAL_CROSSLINK_SELECT)
      .not('emner', 'eq', '[]')
      .order('datert_dato', { ascending: false, nullsFirst: false })
      .limit(200),
  ]);

  const relatedRows = (relatedRes.data ?? []) as SporsmalDbRow[];
  const emnerRows = (emnerPoolRes.data ?? []) as SporsmalDbRow[];
  return dedupeSporsmalRows([...relatedRows, ...emnerRows].map(mapSporsmalCrosslinkRow));
}

export async function loadRelatedSporsmalForStortingetIssue(
  supabase: SupabaseClient,
  issueId: string,
  limit = 8,
): Promise<RelatedSporsmalForIssue[]> {
  const normalizedId = normalizePollIssueId(issueId);
  if (!normalizedId) return [];

  const [issueContexts, sporsmalPool] = await Promise.all([
    loadIssueEmnerContexts(supabase, [normalizedId]),
    loadSporsmalPoolForIssue(supabase, normalizedId),
  ]);

  const issue = issueContexts[0] ?? { issueId: normalizedId, emner: [] };
  if (sporsmalPool.length === 0) return [];

  return pickRelatedSporsmalForIssue(issue, sporsmalPool, limit);
}