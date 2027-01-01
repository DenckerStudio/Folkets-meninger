import { decodePayloadRelatedEntityIds } from '@/lib/cms/payload-related-ids';

export const OFFICIAL_CASE_LOOKBACK_DAYS = 30;
export const OFFICIAL_HEARING_LOOKAHEAD_DAYS = 14;
export const OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS = 3;
export const RECENT_LINKED_BLOG_DAYS = 60;
export const OFFICIAL_CASE_LIMIT = 60;
export const OFFICIAL_HEARING_LIMIT = 40;
const DAY_MS = 86_400_000;

export type OfficialCaseRow = {
  id: string;
  title: string | null;
  status: string | null;
  last_updated_at: string | null;
  sak_kind: string | null;
};

export type OfficialHearingRow = {
  id: string;
  tittel: string;
  horing_status: string | null;
  innspillsfrist: string | null;
  last_synced_at: string | null;
};

export type LinkedBlogCoverageRow = {
  id: string;
  _status: 'draft' | 'published';
  publishedAt?: string | null;
  expiredAt?: string | null;
  review?: { state?: string | null } | null;
  relatedSakIds?: Array<{ id: string }> | null;
  relatedHoringIds?: Array<{ id: string }> | null;
  // Selected only for the protected pending-case evidence check.
  title?: string;
  sourceEvent?: string | null;
  sources?: Array<{ label: string; url: string }> | null;
};

export type LinkedBlogCoverage = {
  recentPublished: number;
  olderPublished: number;
  pending: number;
  expired: number;
  rejected: number;
  unknown: number;
};

export type OfficialEditorialCandidate = {
  kind: 'case' | 'hearing';
  id: string;
  title: string;
  date: string;
  sourceState: 'pending' | 'closed' | 'active';
  /** null means CMS coverage could not be verified, not that no article exists. */
  coverage: LinkedBlogCoverage | null;
};

function isNumericId(id: unknown): id is string {
  return typeof id === 'string' && /^\d{1,12}$/.test(id);
}

function dateMs(date: string | null | undefined): number {
  return typeof date === 'string' && date.trim() ? Date.parse(date) : NaN;
}

export function emptyCoverage(): LinkedBlogCoverage {
  return { recentPublished: 0, olderPublished: 0, pending: 0, expired: 0, rejected: 0, unknown: 0 };
}

export function coverageBucket(post: LinkedBlogCoverageRow, now: number): keyof LinkedBlogCoverage {
  if (post._status === 'published') {
    const publishedAt = dateMs(post.publishedAt);
    if (!Number.isFinite(publishedAt) || publishedAt > now) return 'unknown';
    return publishedAt >= now - RECENT_LINKED_BLOG_DAYS * DAY_MS ? 'recentPublished' : 'olderPublished';
  }
  if (post.review?.state === 'avvist') return 'rejected';
  if (Number.isFinite(dateMs(post.expiredAt))) return 'expired';
  if (post.expiredAt !== null) return 'unknown';
  if (['ny', 'til_vurdering', 'godkjent'].includes(post.review?.state ?? '')) return 'pending';
  return 'unknown';
}

function key(kind: 'case' | 'hearing', id: string) {
  return `${kind}:${id}`;
}

function buildCoverageIndex(posts: readonly LinkedBlogCoverageRow[], now: number) {
  const coverageByEntity = new Map<string, LinkedBlogCoverage>();
  for (const post of posts) {
    const bucket = coverageBucket(post, now);
    const entityKeys = new Set([
      ...decodePayloadRelatedEntityIds(post.relatedSakIds).filter(isNumericId).map(id => key('case', id)),
      ...decodePayloadRelatedEntityIds(post.relatedHoringIds).filter(isNumericId).map(id => key('hearing', id)),
    ]);
    for (const entityKey of entityKeys) {
      const counts = coverageByEntity.get(entityKey) ?? emptyCoverage();
      counts[bucket] += 1;
      coverageByEntity.set(entityKey, counts);
    }
  }
  return coverageByEntity;
}

/** Existing active/published coverage is not new work. Expired drafts are recovery options. */
function opportunityTier(coverage: LinkedBlogCoverage | null): number {
  if (!coverage) return 2; // verify coverage, don't infer a gap
  if (coverage.recentPublished || coverage.pending) return 4;
  if (coverage.unknown || coverage.rejected) return 3;
  if (coverage.expired) return 1;
  return 0;
}

export function buildOfficialEditorialCandidates(input: {
  cases: readonly OfficialCaseRow[];
  hearings: readonly OfficialHearingRow[];
  /** null when the CMS read failed or was incomplete. */
  posts: readonly LinkedBlogCoverageRow[] | null;
  now: Date;
}): OfficialEditorialCandidate[] {
  const now = input.now.getTime();
  const coverage = input.posts === null ? null : buildCoverageIndex(input.posts, now);
  const seen = new Set<string>();
  const candidates: OfficialEditorialCandidate[] = [];
  function add(kind: OfficialEditorialCandidate['kind'], id: string, title: string, date: string, sourceState: OfficialEditorialCandidate['sourceState']) {
    const entityKey = key(kind, id);
    if (seen.has(entityKey)) return;
    seen.add(entityKey);
    candidates.push({
      kind, id, title, date, sourceState,
      coverage: coverage ? coverage.get(entityKey) ?? emptyCoverage() : null,
    });
  }

  for (const row of input.cases) {
    const updatedAt = dateMs(row.last_updated_at);
    if (!isNumericId(row.id) || typeof row.title !== 'string' || !row.title.trim() || typeof row.sak_kind !== 'string' || !row.sak_kind.trim() ||
        !['pending', 'closed'].includes(row.status ?? '') ||
        !Number.isFinite(updatedAt) || updatedAt > now ||
        updatedAt < now - OFFICIAL_CASE_LOOKBACK_DAYS * DAY_MS) continue;
    add('case', row.id, row.title.trim(), new Date(updatedAt).toISOString(), row.status === 'pending' ? 'pending' : 'closed');
  }

  for (const row of input.hearings) {
    const deadline = dateMs(row.innspillsfrist);
    const syncedAt = dateMs(row.last_synced_at);
    if (!isNumericId(row.id) || typeof row.tittel !== 'string' || !row.tittel.trim() || row.tittel.trim() === 'Høring uten tittel' ||
        row.horing_status !== 'Aktiv' ||
        !Number.isFinite(deadline) || deadline <= now ||
        deadline > now + OFFICIAL_HEARING_LOOKAHEAD_DAYS * DAY_MS ||
        !Number.isFinite(syncedAt) || syncedAt > now ||
        syncedAt < now - OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS * DAY_MS) continue;
    add('hearing', row.id, row.tittel.trim(), new Date(deadline).toISOString(), 'active');
  }

  return candidates.sort((a, b) => {
    const tier = opportunityTier(a.coverage) - opportunityTier(b.coverage);
    if (tier) return tier;
    if (a.kind !== b.kind) return a.kind === 'hearing' ? -1 : 1;
    const timeDiff = Date.parse(a.date) - Date.parse(b.date);
    return (a.kind === 'hearing' ? timeDiff : -timeDiff) || a.id.localeCompare(b.id, 'nb');
  });
}
