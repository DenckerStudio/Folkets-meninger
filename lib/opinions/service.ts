import { loadPublicUserDisplays } from '@/lib/identity/public-user-display';
import { resolvePublicAuthor, type UserNameFields } from '@/lib/identity/public-identity';
import { addStanceCount, emptyStanceCounts } from '@/lib/opinions/labels';
import {
  OPINION_BODY_MAX,
  OPINION_BODY_MIN,
  OPINION_LIST_PAGE_SIZE,
  OPINION_REPLY_BODY_MIN,
  OPINION_TITLE_MAX,
  OPINION_TITLE_MIN,
  type OpinionDetail,
  type OpinionListItem,
  type OpinionReplyItem,
  type OpinionStance,
  type OpinionStanceCounts,
  type SakPickerOption,
} from '@/lib/opinions/types';
import {
  hasOpinionFieldErrors,
  isOpinionCreateStance,
  isOpinionStance,
  parseOpinionPoints,
  requiresOpinionBody,
  validateOpinionDraft,
  validateOpinionPoints,
  validateReplyDraft,
} from '@/lib/opinions/validate';
import { resolveSakListStatus } from '@/lib/sak-status';
import { getSakerFromMemoryCache, getSakerWithCache } from '@/lib/stortinget-saker-cache';
import { getAnonSupabase, getServiceSupabase } from '@/lib/supabase';

type UserJoin = {
  first_name: string | null;
  last_name: string | null;
  name: string | null;
};

type OpinionRow = {
  id: string;
  title: string;
  body: string;
  stance: string;
  points: unknown;
  stortinget_issue_id: string | null;
  created_at: string;
  author_user_id: string | null;
  author_kind?: string | null;
  source_label?: string | null;
  users: UserJoin | UserJoin[] | null;
};

type ReplyRow = {
  id: string;
  opinion_id: string;
  stance: string;
  body: string;
  created_at: string;
  updated_at: string;
  author_user_id: string;
  users: UserJoin | UserJoin[] | null;
};

function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

function mapAuthor(
  userId: string,
  users: UserNameFields | UserJoin | UserJoin[] | null | undefined,
): { name: string | null; initials: string } {
  const author = resolvePublicAuthor({ userId, users });
  return {
    name: author?.name ?? null,
    initials: author?.initials ?? '?',
  };
}

async function attachAuthorDisplays<T extends { author_user_id: string | null }>(
  client: ReturnType<typeof getAnonSupabase>,
  rows: T[],
): Promise<Map<string, UserNameFields>> {
  return loadPublicUserDisplays(
    client,
    rows.map((row) => row.author_user_id).filter((id): id is string => Boolean(id)),
  );
}

function mapOpinionRow(
  row: OpinionRow,
  issueTitle: string | null,
  counts: OpinionStanceCounts,
  authorDisplays: Map<string, UserNameFields>,
): OpinionListItem {
  const systemGenerated = row.author_kind === 'system' || row.author_user_id == null;
  const author =
    systemGenerated || !row.author_user_id
      ? { name: null, initials: 'S' }
      : mapAuthor(row.author_user_id, authorDisplays.get(row.author_user_id) ?? row.users);
  const stance: OpinionStance = isOpinionStance(row.stance) ? row.stance : 'blank';
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    stance,
    points: parseOpinionPoints(row.points),
    stortingetIssueId: row.stortinget_issue_id,
    issueTitle,
    createdAt: row.created_at,
    authorUserId: row.author_user_id,
    authorName: author.name,
    authorInitials: author.initials,
    systemGenerated,
    sourceLabel: typeof row.source_label === 'string' ? row.source_label : null,
    counts,
  };
}

function mapReplyRow(
  row: ReplyRow,
  authorDisplays: Map<string, UserNameFields>,
): OpinionReplyItem | null {
  if (!isOpinionStance(row.stance)) return null;
  const author = mapAuthor(row.author_user_id, authorDisplays.get(row.author_user_id) ?? row.users);
  return {
    id: row.id,
    opinionId: row.opinion_id,
    stance: row.stance,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorUserId: row.author_user_id,
    authorName: author.name,
    authorInitials: author.initials,
  };
}

async function loadIssueTitles(issueIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(issueIds.filter(Boolean))];
  const titles = new Map<string, string>();
  if (unique.length === 0 || !supabaseConfigured()) return titles;

  const supabase = getAnonSupabase();
  const { data, error } = await supabase.from('stortinget_issues').select('id, title').in('id', unique);
  if (error) {
    console.error('loadIssueTitles error:', error.message);
    return titles;
  }
  for (const row of data ?? []) {
    if (row.id && row.title) titles.set(String(row.id), String(row.title));
  }
  return titles;
}

/** Strict public presentation must never report partial PostgREST result sets as complete.
 * Request count=exact in the same response and fail closed if the server returns a
 * capped range, no total, or an inconsistent total. Legacy callers retain the old read.
 */
function requireCompleteOpinionReplies(data: unknown, count: number | null): void {
  if (!Array.isArray(data) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || count !== data.length) {
    throw new Error('Ufullstendig svarliste');
  }
}

async function loadCountsByOpinion(opinionIds: string[], strict = false): Promise<Map<string, OpinionStanceCounts>> {
  const map = new Map<string, OpinionStanceCounts>();
  for (const id of opinionIds) {
    map.set(id, emptyStanceCounts());
  }
  if (opinionIds.length === 0 || !supabaseConfigured()) return map;

  const supabase = getAnonSupabase();
  const { data, error, count } = await supabase
    .from('citizen_opinion_replies')
    .select('opinion_id, stance', strict ? { count: 'exact' } : undefined)
    .in('opinion_id', opinionIds)
    .eq('is_removed', false);

  if (error) {
    console.error('loadCountsByOpinion error:', error.message);
    if (strict) throw new Error('Kunne ikke hente svar på meninger');
    return map;
  }

  if (strict) requireCompleteOpinionReplies(data, count);
  for (const row of data ?? []) {
    const id = String(row.opinion_id);
    const stance = row.stance;
    if (!isOpinionStance(stance)) continue;
    const counts = map.get(id) ?? emptyStanceCounts();
    addStanceCount(counts, stance);
    map.set(id, counts);
  }
  return map;
}

const OPINION_SELECT = `
  id,
  title,
  body,
  stance,
  points,
  stortinget_issue_id,
  created_at,
  author_user_id,
  author_kind,
  source_label
`;

const REPLY_SELECT = `
  id,
  opinion_id,
  stance,
  body,
  created_at,
  updated_at,
  author_user_id
`;

async function listSakPickerOptionsFromCache(limit: number, live: boolean): Promise<SakPickerOption[]> {
  const saker = live ? await getSakerWithCache() : getSakerFromMemoryCache();
  const seen = new Set<string>();
  const options: SakPickerOption[] = [];
  for (const sak of saker) {
    if (!sak.id || !sak.title || seen.has(sak.id)) continue;
    seen.add(sak.id);
    options.push({
      id: sak.id,
      title: sak.title,
      category: sak.category || null,
      henvisning: sak.henvisning ?? null,
      status: sak.status,
    });
    if (options.length >= limit) break;
  }
  return options;
}

async function listSakPickerOptionsFromDb(limit: number): Promise<SakPickerOption[]> {
  if (!supabaseConfigured()) return [];

  const supabase = getAnonSupabase();
  const withHenvisning = await supabase
    .from('stortinget_issues')
    .select('id, title, category, henvisning, ferdigbehandlet, status')
    .order('last_synced_at', { ascending: false })
    .limit(limit);

  const result = withHenvisning.error
    ? await supabase
        .from('stortinget_issues')
        .select('id, title, category, ferdigbehandlet, status')
        .order('last_synced_at', { ascending: false })
        .limit(limit)
    : withHenvisning;

  if (result.error) {
    console.error('listSakPickerOptions error:', result.error.message);
    return [];
  }

  return (result.data ?? [])
    .filter((row) => row.id && row.title)
    .map((row) => {
      const cachedStatus =
        typeof row.status === 'string' ? row.status : row.status != null ? String(row.status) : null;
      const ferdigbehandlet =
        typeof row.ferdigbehandlet === 'boolean' ? row.ferdigbehandlet : null;
      return {
        id: String(row.id),
        title: String(row.title),
        category: row.category ? String(row.category) : null,
        henvisning: 'henvisning' in row && row.henvisning ? String(row.henvisning) : null,
        status: resolveSakListStatus({ ferdigbehandlet, cachedStatus }),
      };
    });
}

export async function listSakPickerOptions(
  limit = 300,
  opts?: { live?: boolean },
): Promise<SakPickerOption[]> {
  const fromDb = await listSakPickerOptionsFromDb(limit);
  if (fromDb.length > 0) return fromDb;
  return listSakPickerOptionsFromCache(limit, opts?.live === true);
}

async function listCitizenOpinionsInternal(
  limit: number,
  issueId?: string | null,
  strict = false,
): Promise<OpinionListItem[]> {
  if (!supabaseConfigured()) {
    if (strict) throw new Error('Meninger er utilgjengelige');
    return [];
  }

  const supabase = getAnonSupabase();
  let query = supabase
    .from('citizen_opinions')
    .select(OPINION_SELECT)
    .eq('is_removed', false)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (issueId) {
    query = query.eq('stortinget_issue_id', issueId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('listCitizenOpinions error:', error.message);
    if (strict) throw new Error('Kunne ikke hente meninger');
    return [];
  }

  if (strict && !Array.isArray(data)) throw new Error('Ugyldig meningsliste');
  const rows = (data ?? []) as OpinionRow[];
  const [issueTitles, countsById, authorDisplays] = await Promise.all([
    loadIssueTitles(rows.map((row) => row.stortinget_issue_id).filter((id): id is string => Boolean(id))),
    loadCountsByOpinion(rows.map((row) => row.id), strict),
    attachAuthorDisplays(supabase, rows),
  ]);

  return rows.map((row) => {
    const replyCounts = countsById.get(row.id) ?? emptyStanceCounts();
    const counts = { ...replyCounts };
    if (isOpinionStance(row.stance)) {
      addStanceCount(counts, row.stance);
    }
    const issueTitle = row.stortinget_issue_id ? issueTitles.get(row.stortinget_issue_id) ?? null : null;
    const mapped = mapOpinionRow(row, issueTitle, counts, authorDisplays);
    // Only the strict public feed opts into the reply-only projection.
    return strict ? { ...mapped, replyCounts } : mapped;
  });
}

export async function listCitizenOpinions(limit = OPINION_LIST_PAGE_SIZE, options?: { strict?: boolean }): Promise<OpinionListItem[]> {
  return listCitizenOpinionsInternal(limit, null, options?.strict);
}

export async function listCitizenOpinionsByIssue(
  issueId: string,
  limit = OPINION_LIST_PAGE_SIZE,
  options?: { strict?: boolean },
): Promise<OpinionListItem[]> {
  const id = issueId.trim();
  if (!id) return [];
  return listCitizenOpinionsInternal(limit, id, options?.strict);
}

export type IssueOpinionSummary = {
  total: number;
  counts: OpinionStanceCounts;
  latest: OpinionListItem[];
};

export async function getIssueOpinionSummary(
  issueId: string,
  previewLimit = 3,
): Promise<IssueOpinionSummary> {
  const opinions = await listCitizenOpinionsByIssue(issueId);
  const counts = emptyStanceCounts();
  for (const opinion of opinions) {
    addStanceCount(counts, opinion.stance);
  }
  return {
    total: opinions.length,
    counts,
    latest: opinions.slice(0, Math.max(0, previewLimit)),
  };
}

export async function getSakPickerOption(id: string): Promise<SakPickerOption | null> {
  const sakId = id.trim();
  if (!sakId || !supabaseConfigured()) return null;

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('stortinget_issues')
    .select('id, title, category, ferdigbehandlet, status')
    .eq('id', sakId)
    .maybeSingle();

  if (error || !data || !data.id || !data.title) {
    if (error) console.error('getSakPickerOption error:', error.message);
    return null;
  }

  const cachedStatus =
    typeof data.status === 'string' ? data.status : data.status != null ? String(data.status) : null;
  const ferdigbehandlet = typeof data.ferdigbehandlet === 'boolean' ? data.ferdigbehandlet : null;
  return {
    id: String(data.id),
    title: String(data.title),
    category: data.category ? String(data.category) : null,
    henvisning: null,
    status: resolveSakListStatus({ ferdigbehandlet, cachedStatus }),
  };
}

export async function getCitizenOpinion(id: string, viewerUserId?: string | null, options?: { strict?: boolean }): Promise<OpinionDetail | null> {
  if (!id) return null;
  if (!supabaseConfigured()) {
    if (options?.strict) throw new Error('Meninger er utilgjengelige');
    return null;
  }

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('citizen_opinions')
    .select(OPINION_SELECT)
    .eq('id', id)
    .eq('is_removed', false)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      console.error('getCitizenOpinion error:', error.message);
      if (options?.strict) throw new Error('Kunne ikke hente meningen');
    }
    return null;
  }

  const row = data as OpinionRow;
  const replyResult = await supabase
    .from('citizen_opinion_replies')
    .select(REPLY_SELECT, options?.strict ? { count: 'exact' } : undefined)
    .eq('opinion_id', id)
    .eq('is_removed', false)
    .order('created_at', { ascending: true });

  if (options?.strict) {
    if (replyResult.error) throw new Error('Kunne ikke hente svar på meningen');
    requireCompleteOpinionReplies(replyResult.data, replyResult.count);
  }
  const replyRows = (replyResult.data ?? []) as ReplyRow[];
  const [issueTitles, authorDisplays] = await Promise.all([
    loadIssueTitles(row.stortinget_issue_id ? [row.stortinget_issue_id] : []),
    loadPublicUserDisplays(
      supabase,
      [row.author_user_id, ...replyRows.map((reply) => reply.author_user_id)].filter(
        (userId): userId is string => Boolean(userId),
      ),
    ),
  ]);

  if (replyResult.error) {
    console.error('getCitizenOpinion replies error:', replyResult.error.message);
  }

  const replies = replyRows
    .map((replyRow) => mapReplyRow(replyRow, authorDisplays))
    .filter((item): item is OpinionReplyItem => Boolean(item));

  const counts = emptyStanceCounts();
  if (isOpinionStance(row.stance)) addStanceCount(counts, row.stance);
  for (const reply of replies) addStanceCount(counts, reply.stance);

  const issueTitle = row.stortinget_issue_id ? issueTitles.get(row.stortinget_issue_id) ?? null : null;
  const listItem = mapOpinionRow(row, issueTitle, counts, authorDisplays);
  const viewerReply = viewerUserId ? replies.find((reply) => reply.authorUserId === viewerUserId) ?? null : null;

  return {
    ...listItem,
    replies,
    viewerReply,
  };
}

export async function createCitizenOpinion(
  userId: string,
  input: {
    title: string;
    body: string;
    stance: unknown;
    points?: unknown;
    stortingetIssueId?: string | null;
  },
): Promise<string> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Tjenesten er ikke konfigurert');
  }

  const title = input.title.trim();
  const body = input.body.trim();
  const pointsResult = validateOpinionPoints(input.points);
  const errors = validateOpinionDraft({ title, body, stance: input.stance, points: input.points });
  if (hasOpinionFieldErrors(errors) || !isOpinionCreateStance(input.stance) || pointsResult.error) {
    throw new Error(errors.title || errors.body || errors.stance || errors.points || 'Ugyldig mening');
  }
  if (title.length < OPINION_TITLE_MIN || title.length > OPINION_TITLE_MAX) {
    throw new Error('Ugyldig tittel');
  }
  if (body.length > OPINION_BODY_MAX) {
    throw new Error('Ugyldig begrunnelse');
  }
  if (requiresOpinionBody(input.stance) && body.length < OPINION_BODY_MIN) {
    throw new Error('Ugyldig begrunnelse');
  }

  const service = getServiceSupabase();
  const { data, error } = await service.rpc('create_citizen_opinion', {
    p_user_id: userId,
    p_title: title,
    p_body: body,
    p_stance: input.stance,
    p_stortinget_issue_id: input.stortingetIssueId?.trim() || null,
    p_points: pointsResult.points,
  });

  if (error) {
    throw new Error(error.message);
  }

  return String(data);
}

export async function createCitizenOpinionReply(
  userId: string,
  opinionId: string,
  input: { body: string; stance: unknown },
): Promise<string> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Tjenesten er ikke konfigurert');
  }

  const body = input.body.trim();
  const errors = validateReplyDraft({ body, stance: input.stance });
  if (hasOpinionFieldErrors(errors) || !isOpinionStance(input.stance)) {
    throw new Error(errors.body || errors.stance || 'Ugyldig svar');
  }
  if (body.length > OPINION_BODY_MAX) {
    throw new Error('Ugyldig begrunnelse');
  }
  if (requiresOpinionBody(input.stance) && body.length < OPINION_REPLY_BODY_MIN) {
    throw new Error('Ugyldig begrunnelse');
  }

  const service = getServiceSupabase();
  const { data, error } = await service.rpc('create_citizen_opinion_reply', {
    p_user_id: userId,
    p_opinion_id: opinionId,
    p_stance: input.stance,
    p_body: body,
  });

  if (error) {
    throw new Error(error.message);
  }

  return String(data);
}
