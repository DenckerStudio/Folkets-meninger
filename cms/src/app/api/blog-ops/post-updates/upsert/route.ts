import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { verifyBlogOpsHmac } from '@/lib/blogOpsAuth';
import { isValidBlogSlug, normalizeBlogSlug } from '@/lib/blogSlug';

export const dynamic = 'force-dynamic';

type UpsertBody = {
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

function isPgUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code: string }).code === '23505',
  );
}

function buildExistingResponse(args: {
  existing: { id: string | number; visibility?: string; _status?: string };
  eventKey: string;
  slug: string;
}): NextResponse {
  const { existing, eventKey, slug } = args;
  const hidden = existing.visibility === 'hidden';
  return NextResponse.json({
    ok: true,
    id: String(existing.id),
    eventKey,
    slug,
    publish: existing._status === 'published',
    visibility: hidden ? 'hidden' : 'visible',
    created: false,
    skippedHidden: hidden,
  });
}

export async function POST(request: Request) {
  const verified = await verifyBlogOpsHmac(request);
  if (!verified.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: UpsertBody;
  try {
    body = JSON.parse(verified.body) as UpsertBody;
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const slug = normalizeBlogSlug(typeof body.slug === 'string' ? body.slug : '');
  if (!isValidBlogSlug(slug)) {
    return NextResponse.json({ error: 'Ugyldig slug' }, { status: 400 });
  }

  const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
  const updateDate = typeof body.updateDate === 'string' ? body.updateDate.trim() : '';
  const bodyMarkdown = typeof body.bodyMarkdown === 'string' ? body.bodyMarkdown.trim() : '';
  if (!eventId || !updateDate || !bodyMarkdown) {
    return NextResponse.json({ error: 'eventId, updateDate og bodyMarkdown er påkrevd' }, { status: 400 });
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

  const payload = await getPayload({ config });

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
    return NextResponse.json({ error: 'Fant ikke publisert innlegg' }, { status: 404 });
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
    return buildExistingResponse({ existing, eventKey, slug });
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
    matchEvidence: body.matchEvidence ?? null,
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

    return NextResponse.json({
      ok: true,
      id: String(created.id),
      eventKey,
      slug,
      publish,
      visibility: 'visible',
      created: true,
      skippedHidden: false,
    });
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
        return buildExistingResponse({
          existing: doc as { id: string | number; visibility?: string; _status?: string },
          eventKey,
          slug,
        });
      }
    }
    return NextResponse.json({ error: 'Kunne ikke lagre oppdatering' }, { status: 500 });
  }
}