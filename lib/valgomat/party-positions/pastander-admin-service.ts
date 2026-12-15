import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';
import type {
  ValgomatPastanderAdminListQuery,
  ValgomatPastanderCreateBody,
  ValgomatPastanderUpdateBody,
} from '@/lib/valgomat/party-positions/pastander-admin-schema';

export type ValgomatPastandAdminListItem = {
  id: string;
  stortinget_issue_id: string;
  issue_title: string | null;
  tekst: string;
  aktiv: boolean;
  created_at: string;
  updated_at: string;
};

export type ValgomatPastandAdminListResponse = {
  items: ValgomatPastandAdminListItem[];
  total: number;
  limit: number;
  offset: number;
};

export type StortingetIssuePickItem = {
  id: string;
  title: string | null;
};

function sanitizeIlike(value: string): string {
  return value.replace(/[%_\\]/g, '').trim();
}

function titleFromJoin(
  joined: { title: string | null } | { title: string | null }[] | null,
): string | null {
  if (!joined) return null;
  if (Array.isArray(joined)) return joined[0]?.title ?? null;
  return joined.title ?? null;
}

async function stortingetIssueExists(issueId: string): Promise<boolean> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id')
    .eq('id', issueId)
    .maybeSingle();
  if (error) {
    logPostgrestError('[valgomat/admin/pastander] issue lookup', error);
    return false;
  }
  return Boolean(data?.id);
}

export async function searchStortingetIssuesForPastanderAdmin(
  query: string,
  limit = 15,
): Promise<StortingetIssuePickItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const service = getServiceSupabase();
  const hits = new Map<string, StortingetIssuePickItem>();

  const { data: exact } = await service
    .from('stortinget_issues')
    .select('id, title')
    .eq('id', trimmed)
    .maybeSingle();
  if (exact?.id) {
    hits.set(String(exact.id), {
      id: String(exact.id),
      title: typeof exact.title === 'string' ? exact.title : null,
    });
  }

  const like = sanitizeIlike(trimmed);
  if (like) {
    const { data: titleHits } = await service
      .from('stortinget_issues')
      .select('id, title')
      .ilike('title', `%${like}%`)
      .limit(limit);
    for (const row of titleHits ?? []) {
      hits.set(String(row.id), {
        id: String(row.id),
        title: typeof row.title === 'string' ? row.title : null,
      });
    }
  }

  return [...hits.values()].slice(0, limit);
}

function rowMatchesQuery(row: ValgomatPastandAdminListItem, q: string): boolean {
  const needle = q.toLowerCase();
  return (
    row.tekst.toLowerCase().includes(needle) ||
    row.stortinget_issue_id.toLowerCase().includes(needle) ||
    (row.issue_title?.toLowerCase().includes(needle) ?? false)
  );
}

export async function listValgomatPastanderForAdmin(
  query: ValgomatPastanderAdminListQuery,
): Promise<
  | { ok: true; payload: ValgomatPastandAdminListResponse }
  | { ok: false; error: string; status: number }
> {
  const service = getServiceSupabase();
  let request = service
    .from('valgomat_pastander')
    .select(
      `
        id,
        stortinget_issue_id,
        tekst,
        aktiv,
        created_at,
        updated_at,
        stortinget_issues ( title )
      `,
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(query.offset, query.offset + query.limit - 1);

  if (query.aktiv === 'true') {
    request = request.eq('aktiv', true);
  } else if (query.aktiv === 'false') {
    request = request.eq('aktiv', false);
  }

  if (query.stortinget_issue_id) {
    request = request.eq('stortinget_issue_id', query.stortinget_issue_id);
  }

  const { data, error, count } = await request;

  if (error) {
    logPostgrestError('[valgomat/admin/pastander] list', error);
    return { ok: false, error: 'Kunne ikke hente påstander', status: 500 };
  }

  type Row = {
    id: string;
    stortinget_issue_id: string;
    tekst: string;
    aktiv: boolean;
    created_at: string;
    updated_at: string;
    stortinget_issues: { title: string | null } | { title: string | null }[] | null;
  };

  let items: ValgomatPastandAdminListItem[] = (data as Row[] | null ?? []).map((row) => ({
    id: row.id,
    stortinget_issue_id: row.stortinget_issue_id,
    issue_title: titleFromJoin(row.stortinget_issues),
    tekst: row.tekst,
    aktiv: row.aktiv,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  if (query.q) {
    items = items.filter((row) => rowMatchesQuery(row, query.q!));
  }

  return {
    ok: true,
    payload: {
      items,
      total: query.q ? items.length : (count ?? items.length),
      limit: query.limit,
      offset: query.offset,
    },
  };
}

export async function createValgomatPastandForAdmin(
  body: ValgomatPastanderCreateBody,
): Promise<
  | { ok: true; item: ValgomatPastandAdminListItem }
  | { ok: false; code: 'validation' | 'db_error'; message: string }
> {
  if (!(await stortingetIssueExists(body.stortinget_issue_id))) {
    return {
      ok: false,
      code: 'validation',
      message: 'Finner ingen Stortingssak med denne id-en.',
    };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('valgomat_pastander')
    .insert({
      stortinget_issue_id: body.stortinget_issue_id,
      tekst: body.tekst,
      aktiv: true,
    })
    .select(
      `
        id,
        stortinget_issue_id,
        tekst,
        aktiv,
        created_at,
        updated_at,
        stortinget_issues ( title )
      `,
    )
    .single();

  if (error || !data) {
    logPostgrestError('[valgomat/admin/pastander] create', error);
    return { ok: false, code: 'db_error', message: 'Kunne ikke opprette påstand' };
  }

  const row = data as RowWithJoin;
  return {
    ok: true,
    item: mapAdminRow(row),
  };
}

type RowWithJoin = {
  id: string;
  stortinget_issue_id: string;
  tekst: string;
  aktiv: boolean;
  created_at: string;
  updated_at: string;
  stortinget_issues: { title: string | null } | { title: string | null }[] | null;
};

function mapAdminRow(row: RowWithJoin): ValgomatPastandAdminListItem {
  return {
    id: row.id,
    stortinget_issue_id: row.stortinget_issue_id,
    issue_title: titleFromJoin(row.stortinget_issues),
    tekst: row.tekst,
    aktiv: row.aktiv,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function updateValgomatPastandForAdmin(
  pastandId: string,
  body: ValgomatPastanderUpdateBody,
): Promise<
  | { ok: true; item: ValgomatPastandAdminListItem }
  | { ok: false; code: 'not_found' | 'validation' | 'db_error'; message: string }
> {
  const id = pastandId.trim();
  if (!id) {
    return { ok: false, code: 'validation', message: 'Mangler id' };
  }

  if (body.stortinget_issue_id && !(await stortingetIssueExists(body.stortinget_issue_id))) {
    return {
      ok: false,
      code: 'validation',
      message: 'Finner ingen Stortingssak med denne id-en.',
    };
  }

  const patch: { stortinget_issue_id?: string; tekst?: string } = {};
  if (body.stortinget_issue_id !== undefined) patch.stortinget_issue_id = body.stortinget_issue_id;
  if (body.tekst !== undefined) patch.tekst = body.tekst;

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('valgomat_pastander')
    .update(patch)
    .eq('id', id)
    .select(
      `
        id,
        stortinget_issue_id,
        tekst,
        aktiv,
        created_at,
        updated_at,
        stortinget_issues ( title )
      `,
    )
    .maybeSingle();

  if (error) {
    logPostgrestError('[valgomat/admin/pastander] update', error);
    return { ok: false, code: 'db_error', message: 'Kunne ikke oppdatere påstand' };
  }
  if (!data) {
    return { ok: false, code: 'not_found', message: 'Påstanden finnes ikke' };
  }

  return { ok: true, item: mapAdminRow(data as RowWithJoin) };
}

export async function deactivateValgomatPastandForAdmin(
  pastandId: string,
): Promise<
  | { ok: true; item: ValgomatPastandAdminListItem }
  | { ok: false; code: 'not_found' | 'db_error'; message: string }
> {
  const id = pastandId.trim();
  if (!id) {
    return { ok: false, code: 'not_found', message: 'Påstanden finnes ikke' };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('valgomat_pastander')
    .update({ aktiv: false })
    .eq('id', id)
    .select(
      `
        id,
        stortinget_issue_id,
        tekst,
        aktiv,
        created_at,
        updated_at,
        stortinget_issues ( title )
      `,
    )
    .maybeSingle();

  if (error) {
    logPostgrestError('[valgomat/admin/pastander] deactivate', error);
    return { ok: false, code: 'db_error', message: 'Kunne ikke deaktivere påstand' };
  }
  if (!data) {
    return { ok: false, code: 'not_found', message: 'Påstanden finnes ikke' };
  }

  return { ok: true, item: mapAdminRow(data as RowWithJoin) };
}