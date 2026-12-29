import type { Payload } from 'payload';
import type { PostUpdate } from '@/payload-types';
import { isPgUniqueViolation } from '@/lib/pg-errors';
import { isValidBlogSlug, normalizeBlogSlug } from '@/lib/blogSlug';

function jsonFieldFromOps(value: unknown): PostUpdate['matchEvidence'] {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return value as Record<string, unknown>;
  return null;
}

export type UpsertBody = {
  slug?: string;
  eventId?: string;
  updateDate?: string;
  bodyMarkdown?: string;
  sources?: Array<{ label?: string; url?: string }>;
  sourceCorpus?: string;
  factReceipt?: string;
  matchEvidence?: unknown;
  publish?: boolean;
};

export type UpsertHandlerResult =
  | { ok: true; status: number; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

function buildEventKey(postId: string | number, eventId: string): string {
  return `${String(postId)}::${eventId.trim()}`;
}

function isoDateToPayload(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T12:00:00.000Z`;
  }
  return trimmed;
}

export async function blogOpsPostUpdatesUpsertHandler(
  body: UpsertBody,
  payload: Payload,
): Promise<UpsertHandlerResult> {
  const slug = normalizeBlogSlug(typeof body.slug === 'string' ? body.slug : '');
  if (!isValidBlogSlug(slug)) {
    return { ok: false, status: 400, error: 'Ugyldig slug' };
  }

  const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
  const updateDate = typeof body.updateDate === 'string' ? body.updateDate.trim() : '';
  const bodyMarkdown = typeof body.bodyMarkdown === 'string' ? body.bodyMarkdown.trim() : '';
  if (!eventId || !updateDate || !bodyMarkdown) {
    return { ok: false, status: 400, error: 'eventId, updateDate og bodyMarkdown er påkrevd' };
  }

  const publish = body.publish === true;
  const sources = Array.isArray(body.sources)
    ? body.sources
        .map((row) => ({
          label: typeof row.label === 'string' ? row.label.trim() : '',
          url: typeof row.url === 'string' ? row.url.trim() : '',
        }))
        .filter((row) => row.label && row.url)
    : [];

  const foundPost = await payload.find({
    collection: 'posts',
    where: {
      and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  });

  const post = foundPost.docs[0];
  if (!post?.id) {
    return { ok: false, status: 404, error: 'Fant ikke publisert innlegg' };
  }

  const eventKey = buildEventKey(post.id, eventId);

  const existingResult = await payload.find({
    collection: 'post-updates',
    where: { eventKey: { equals: eventKey } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  });

  const existing = existingResult.docs[0] as
    | {
        id: string | number;
        visibility?: string;
        _status?: string;
      }
    | undefined;

  if (existing?.id) {
    const hidden = existing.visibility === 'hidden';
    return {
      ok: true,
      status: 200,
      body: {
        ok: true,
        id: String(existing.id),
        eventKey,
        slug,
        publish: existing._status === 'published',
        visibility: hidden ? 'hidden' : 'visible',
        created: false,
        skippedHidden: hidden,
      },
    };
  }

  const now = new Date().toISOString();
  const data = {
    post: post.id,
    eventKey,
    eventId,
    updateDate: isoDateToPayload(updateDate),
    bodyMarkdown,
    sources,
    sourceCorpus: typeof body.sourceCorpus === 'string' ? body.sourceCorpus : '',
    factReceipt: typeof body.factReceipt === 'string' ? body.factReceipt : '',
    matchEvidence: jsonFieldFromOps(body.matchEvidence),
    visibility: 'visible' as const,
    _status: publish ? ('published' as const) : ('draft' as const),
    publishedAt: publish ? now : null,
  };

  try {
    const created = await payload.create({
      collection: 'post-updates',
      depth: 0,
      overrideAccess: true,
      data,
    });

    return {
      ok: true,
      status: 200,
      body: {
        ok: true,
        id: String(created.id),
        eventKey,
        slug,
        publish,
        visibility: 'visible',
        created: true,
        skippedHidden: false,
      },
    };
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      const raced = await payload.find({
        collection: 'post-updates',
        where: { eventKey: { equals: eventKey } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      });
      const doc = raced.docs[0];
      if (doc?.id) {
        const hidden = (doc as { visibility?: string }).visibility === 'hidden';
        return {
          ok: true,
          status: 200,
          body: {
            ok: true,
            id: String(doc.id),
            eventKey,
            slug,
            publish: (doc as { _status?: string })._status === 'published',
            visibility: hidden ? 'hidden' : 'visible',
            created: false,
            skippedHidden: hidden,
          },
        };
      }
    }
    return { ok: false, status: 500, error: 'Kunne ikke lagre oppdatering' };
  }
}