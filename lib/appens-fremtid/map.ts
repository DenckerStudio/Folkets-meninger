import {
  isRoadmapStatus,
  isSuggestionAudience,
  isSuggestionCategory,
  isSuggestionStatus,
  isSuggestionVote,
  type ChangelogEntry,
  type RoadmapItem,
  type SuggestionRecord,
} from '@/lib/appens-fremtid/constants';

function asCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function mapSuggestionRow(row: Record<string, unknown>): SuggestionRecord | null {
  if (typeof row.id !== 'string' || typeof row.user_id !== 'string') return null;
  const body = typeof row.body === 'string' ? row.body : '';
  const title =
    typeof row.title === 'string' && row.title.trim()
      ? row.title
      : body.slice(0, 80);
  if (!title || !body) return null;

  const status = isSuggestionStatus(row.status) ? row.status : 'new';
  const category = isSuggestionCategory(row.category) ? row.category : 'annet';
  const audience = isSuggestionAudience(row.audience) ? row.audience : 'alle';

  return {
    id: row.id,
    userId: row.user_id,
    title,
    body,
    category,
    audience,
    status,
    votingOpen: row.voting_open === true,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    handledAt: typeof row.handled_at === 'string' ? row.handled_at : null,
    handledBy: typeof row.handled_by === 'string' ? row.handled_by : null,
    authorName: typeof row.author_name === 'string' && row.author_name.trim() ? row.author_name : null,
    upCount: asCount(row.up_count),
    downCount: asCount(row.down_count),
    myVote: isSuggestionVote(row.my_vote) ? row.my_vote : null,
  };
}

export function mapChangelogRow(row: Record<string, unknown>): ChangelogEntry | null {
  if (typeof row.id !== 'string' || typeof row.title !== 'string' || typeof row.body !== 'string') {
    return null;
  }
  const publicationStatus =
    row.publication_status === 'draft' ||
    row.publication_status === 'published' ||
    row.publication_status === 'postponed' ||
    row.publication_status === 'discarded' ||
    row.publication_status === 'merged'
      ? row.publication_status
      : row.published_at
        ? 'published'
        : 'draft';
  const sourcePrRaw = row.source_pr;
  const sourcePr =
    typeof sourcePrRaw === 'number' && Number.isFinite(sourcePrRaw)
      ? Math.floor(sourcePrRaw)
      : typeof sourcePrRaw === 'string' && sourcePrRaw.trim()
        ? Number.parseInt(sourcePrRaw, 10)
        : null;

  const ingestSource =
    row.ingest_source === 'pr_field' || row.ingest_source === 'ai' ? row.ingest_source : null;

  const sourcePrNumbers = Array.isArray(row.source_pr_numbers)
    ? row.source_pr_numbers
        .map((value) => (typeof value === 'number' ? value : Number(value)))
        .filter((value) => Number.isFinite(value))
        .map((value) => Math.floor(value))
    : null;

  return {
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    publishedAt: typeof row.published_at === 'string' ? row.published_at : null,
    publicationStatus,
    sourcePr: sourcePr != null && Number.isFinite(sourcePr) ? sourcePr : null,
    sourcePrNumbers: sourcePrNumbers?.length ? sourcePrNumbers : null,
    sourcePrMergedAt:
      typeof row.source_pr_merged_at === 'string' && row.source_pr_merged_at
        ? row.source_pr_merged_at
        : null,
    postponedUntil:
      typeof row.postponed_until === 'string' && row.postponed_until ? row.postponed_until : null,
    ingestSource,
    reviewNote:
      typeof row.review_note === 'string' && row.review_note.trim() ? row.review_note.trim() : null,
    prUrl: typeof row.pr_url === 'string' && row.pr_url.trim() ? row.pr_url.trim() : null,
    adminEditedAt:
      typeof row.admin_edited_at === 'string' && row.admin_edited_at ? row.admin_edited_at : null,
  };
}

export function mapRoadmapRow(row: Record<string, unknown>): RoadmapItem | null {
  if (typeof row.id !== 'string' || typeof row.title !== 'string' || typeof row.body !== 'string') {
    return null;
  }
  if (!isRoadmapStatus(row.status)) return null;
  const sortRaw = typeof row.sort_order === 'number' ? row.sort_order : Number(row.sort_order);
  const slug =
    typeof row.slug === 'string' && row.slug.trim() ? row.slug.trim() : '';
  if (!slug) return null;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status,
    slug,
    sortOrder: Number.isFinite(sortRaw) ? Math.floor(sortRaw) : 0,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
  };
}
