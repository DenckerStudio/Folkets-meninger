import type { Payload } from 'payload';

export type PostCmsStatus = 'draft' | 'published' | 'unknown';

export type PostReviewState = 'ny' | 'til_vurdering' | 'godkjent' | 'avvist' | null;

export type PostLookupHit = {
  id: string;
  slug: string;
  cmsStatus: PostCmsStatus;
  reviewState?: PostReviewState;
  sourceEvent?: string;
  updatedAt?: string;
  expiredAt?: string | null;
  title?: string;
};

function resolveReviewState(doc: {
  review?: { state?: unknown };
}): PostReviewState {
  const raw = doc.review?.state;
  if (raw === 'ny' || raw === 'til_vurdering' || raw === 'godkjent' || raw === 'avvist') {
    return raw;
  }
  return null;
}

function resolveCmsStatus(value: unknown): PostCmsStatus {
  if (value === 'published') return 'published';
  if (value === 'draft') return 'draft';
  return 'unknown';
}

export async function findPostBySlugOrSourceEvent(
  payload: Payload,
  args: { slug?: string; sourceEvent?: string },
): Promise<PostLookupHit | null> {
  const slug = args.slug?.trim();
  const sourceEvent = args.sourceEvent?.trim();

  if (sourceEvent) {
    const byEvent = await payload.find({
      collection: 'posts',
      where: { sourceEvent: { equals: sourceEvent } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      pagination: false,
    });
    const doc = byEvent.docs[0];
    if (doc?.id) {
      const row = doc as { sourceEvent?: string; updatedAt?: string; title?: string };
      return {
        id: String(doc.id),
        slug: String(doc.slug),
        cmsStatus: resolveCmsStatus((doc as { _status?: string })._status),
        reviewState: resolveReviewState(doc as { review?: { state?: unknown } }),
        sourceEvent: typeof row.sourceEvent === 'string' ? row.sourceEvent : undefined,
        updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : undefined,
        title: typeof row.title === 'string' ? row.title : undefined,
      };
    }
  }

  if (slug) {
    const bySlug = await payload.find({
      collection: 'posts',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      pagination: false,
    });
    const doc = bySlug.docs[0];
    if (doc?.id) {
      const row = doc as { sourceEvent?: string; updatedAt?: string; title?: string };
      return {
        id: String(doc.id),
        slug: String(doc.slug),
        cmsStatus: resolveCmsStatus((doc as { _status?: string })._status),
        reviewState: resolveReviewState(doc as { review?: { state?: unknown } }),
        sourceEvent: typeof row.sourceEvent === 'string' ? row.sourceEvent : undefined,
        updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : undefined,
        title: typeof row.title === 'string' ? row.title : undefined,
      };
    }
  }

  return null;
}

export async function findPostsBySourceEventPrefix(
  payload: Payload,
  prefix: string,
  limit = 20,
): Promise<PostLookupHit[]> {
  const trimmed = prefix.trim();
  if (!trimmed) return [];

  const escaped = trimmed.replace(/[%_\\]/g, '\\$&');
  const result = await payload.find({
    collection: 'posts',
    draft: false,
    where: { sourceEvent: { like: `${escaped}%` } },
    limit,
    sort: '-updatedAt',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  });

  // Payload's main table can retain an old draft snapshot (including a null
  // expiredAt) after an editorial update saved through draft:true. Preserve
  // the published/main identity used for deduplication and refresh only rows
  // that are still drafts. Never replace a published row with its draft revision.
  const draftIds = (result.docs ?? [])
    .filter((doc) => doc?.id && resolveCmsStatus((doc as { _status?: string })._status) === 'draft')
    .map((doc) => doc.id);
  const currentDrafts = new Map<string, (typeof result.docs)[number]>();
  const ambiguousDrafts = new Set<string>();
  if (draftIds.length > 0) {
    const latest = await payload.find({
      collection: 'posts',
      draft: true,
      where: { id: { in: draftIds }, _status: { equals: 'draft' } },
      limit: draftIds.length,
      depth: 0,
      overrideAccess: true,
      pagination: false,
    });
    const allowed = new Set(draftIds.map(String));
    for (const doc of latest.docs ?? []) {
      const id = String(doc?.id ?? '');
      if (!allowed.has(id) || resolveCmsStatus((doc as { _status?: string })._status) !== 'draft') continue;
      if (currentDrafts.has(id)) {
        ambiguousDrafts.add(id);
        continue;
      }
      currentDrafts.set(id, doc);
    }
  }

  const hits: PostLookupHit[] = [];
  for (const doc of result.docs ?? []) {
    if (!doc?.id) continue;
    type Row = {
      sourceEvent?: string;
      updatedAt?: string;
      expiredAt?: string | null;
      slug?: string;
      _status?: string;
      title?: string;
      review?: { state?: unknown };
    };
    const original = doc as Row;
    const originalStatus = resolveCmsStatus(original._status);
    const latest = currentDrafts.get(String(doc.id)) as Row | undefined;
    const verifiedDraft =
      originalStatus === 'draft' && !ambiguousDrafts.has(String(doc.id)) &&
      typeof original.sourceEvent === 'string' && latest && latest.sourceEvent === original.sourceEvent
        ? latest
        : undefined;
    const row = verifiedDraft ?? original;
    const cmsStatus = originalStatus === 'draft' && !verifiedDraft ? 'unknown' : originalStatus;
    const expiredAt = originalStatus === 'published' ? null : verifiedDraft
      ? typeof verifiedDraft.expiredAt === 'string' ? verifiedDraft.expiredAt
        : verifiedDraft.expiredAt === null ? null : undefined
      : undefined;

    hits.push({
      id: String(doc.id),
      slug: String(row.slug ?? ''),
      cmsStatus,
      reviewState: cmsStatus === 'unknown' ? null : resolveReviewState(row),
      sourceEvent: typeof row.sourceEvent === 'string' ? row.sourceEvent : undefined,
      updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : undefined,
      expiredAt,
      title: typeof row.title === 'string' ? row.title : undefined,
    });
  }
  return hits;
}
