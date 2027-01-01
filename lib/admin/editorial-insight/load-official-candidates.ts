import 'server-only';

import { getCmsEditorKey, payloadFetchList } from '@/lib/cms/payload-client';
import { getAnonSupabase } from '@/lib/supabase';
import {
  buildOfficialEditorialCandidates,
  OFFICIAL_CASE_LIMIT, OFFICIAL_CASE_LOOKBACK_DAYS,
  OFFICIAL_HEARING_LIMIT, OFFICIAL_HEARING_LOOKAHEAD_DAYS, OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS,
  type LinkedBlogCoverageRow, type OfficialCaseRow, type OfficialHearingRow,
} from './official-candidates';

const DAY_MS = 86_400_000;
const CMS_PAGE_SIZE = 100;
const CMS_MAX_PAGES = 10;
const CMS_FIELDS = {
  'select[_status]': 'true', 'select[publishedAt]': 'true', 'select[expiredAt]': 'true',
  'select[review][state]': 'true', 'select[relatedSakIds]': 'true', 'select[relatedHoringIds]': 'true',
} as const;

async function loadLinkedBlogCoverage(
  status: LinkedBlogCoverageRow['_status'], apiKey: string, expired?: boolean, includeIdentity = false,
) {
  const posts: LinkedBlogCoverageRow[] = [];
  const ids = new Set<string>();
  let total: number | null = null;
  for (let page = 1; page <= CMS_MAX_PAGES; page++) {
    const data = await payloadFetchList<LinkedBlogCoverageRow>('posts', {
      depth: 0, draft: status === 'draft', page, limit: CMS_PAGE_SIZE, sort: 'id',
      'where[_status][equals]': status,
      // Explicit query partition; a nullable field can be omitted on older Payload rows.
      ...(expired === undefined ? {} : { 'where[expiredAt][exists]': String(expired) }),
      ...CMS_FIELDS,
      ...(includeIdentity ? {
        'select[title]': 'true', 'select[sourceEvent]': 'true', 'select[sources]': 'true',
      } : {}),
    }, { apiKey, revalidate: 0 });

    if (!Array.isArray(data.docs) || data.page !== page ||
        !Number.isSafeInteger(data.totalDocs) || data.totalDocs < 0 ||
        !Number.isSafeInteger(data.totalPages) || data.totalPages < 1 ||
        data.totalPages > CMS_MAX_PAGES || data.totalDocs > CMS_PAGE_SIZE * CMS_MAX_PAGES ||
        data.totalPages !== Math.max(1, Math.ceil(data.totalDocs / CMS_PAGE_SIZE)) ||
        data.hasNextPage !== (page < data.totalPages) ||
        (total !== null && total !== data.totalDocs) ||
        data.docs.length !== Math.max(0, Math.min(CMS_PAGE_SIZE, data.totalDocs - (page - 1) * CMS_PAGE_SIZE))) {
      throw new Error('Incomplete CMS coverage');
    }
    total = data.totalDocs;
    for (const post of data.docs) {
      if (!post?.id || ids.has(String(post.id)) || post._status !== status) {
        throw new Error('Unexpected CMS coverage row');
      }
      if (!Object.hasOwn(post, 'relatedSakIds') || !Object.hasOwn(post, 'relatedHoringIds')) {
        throw new Error('Missing CMS coverage links');
      }
      for (const links of [post.relatedSakIds, post.relatedHoringIds]) {
        if (links != null && (!Array.isArray(links) ||
            links.some(link => !link || typeof link.id !== 'string'))) {
          throw new Error('Unexpected CMS coverage link');
        }
      }
      if (includeIdentity && (
        typeof post.title !== 'string' || !post.title.trim() ||
        !Object.hasOwn(post, 'sourceEvent') || (post.sourceEvent !== null && typeof post.sourceEvent !== 'string') ||
        !Object.hasOwn(post, 'sources') || (post.sources != null && (
          !Array.isArray(post.sources) || post.sources.some(source =>
            !source || typeof source.label !== 'string' || typeof source.url !== 'string')
        ))
      )) throw new Error('Incomplete CMS coverage identity');
      ids.add(String(post.id));
      posts.push(expired === false && post.expiredAt == null ? { ...post, expiredAt: null } : post);
    }
    if (!data.hasNextPage) return posts;
  }
  throw new Error('Incomplete CMS coverage');
}

export async function loadOfficialBlogCoverage(includeIdentity = false): Promise<LinkedBlogCoverageRow[] | null> {
  const apiKey = getCmsEditorKey();
  if (!apiKey) return null;
  try {
    const [published, activeDrafts, expiredDrafts] = await Promise.all([
      loadLinkedBlogCoverage('published', apiKey, undefined, includeIdentity),
      loadLinkedBlogCoverage('draft', apiKey, false, includeIdentity),
      loadLinkedBlogCoverage('draft', apiKey, true, includeIdentity),
    ]);
    // A concurrent restore/expiry between queries can produce a duplicate: fail closed.
    const activeIds = new Set(activeDrafts.map(row => String(row.id)));
    if (expiredDrafts.some(row => activeIds.has(String(row.id)))) return null;
    return [...published, ...activeDrafts, ...expiredDrafts];
  } catch {
    return null;
  }
}

async function loadCases(now: Date): Promise<OfficialCaseRow[] | null> {
  try {
    const { data, error } = await getAnonSupabase().from('stortinget_issues')
      .select('id,title,status,last_updated_at,sak_kind')
      .in('status', ['pending', 'closed'])
      .not('title', 'is', null)
      .not('sak_kind', 'is', null)
      .gte('last_updated_at', new Date(now.getTime() - OFFICIAL_CASE_LOOKBACK_DAYS * DAY_MS).toISOString())
      .lte('last_updated_at', now.toISOString())
      .order('last_updated_at', { ascending: false }).order('id')
      .limit(OFFICIAL_CASE_LIMIT).abortSignal(AbortSignal.timeout(4500));
    return error || !Array.isArray(data) ? null : data as OfficialCaseRow[];
  } catch {
    return null;
  }
}

async function loadHearings(now: Date): Promise<OfficialHearingRow[] | null> {
  try {
    const { data, error } = await getAnonSupabase().from('stortinget_hearings')
      .select('id,tittel,horing_status,innspillsfrist,last_synced_at')
      .eq('horing_status', 'Aktiv')
      .gt('innspillsfrist', now.toISOString())
      .lte('innspillsfrist', new Date(now.getTime() + OFFICIAL_HEARING_LOOKAHEAD_DAYS * DAY_MS).toISOString())
      .gte('last_synced_at', new Date(now.getTime() - OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS * DAY_MS).toISOString())
      .order('innspillsfrist').order('id')
      .limit(OFFICIAL_HEARING_LIMIT).abortSignal(AbortSignal.timeout(4500));
    return error || !Array.isArray(data) ? null : data as OfficialHearingRow[];
  } catch {
    return null;
  }
}

export async function loadOfficialEditorialCandidates() {
  const now = new Date();
  const [cases, hearings, posts] = await Promise.all([
    loadCases(now), loadHearings(now), loadOfficialBlogCoverage(),
  ]);
  return {
    candidates: buildOfficialEditorialCandidates({ cases: cases ?? [], hearings: hearings ?? [], posts, now }),
    casesAvailable: cases !== null,
    hearingsAvailable: hearings !== null,
    coverageAvailable: posts !== null,
  };
}
