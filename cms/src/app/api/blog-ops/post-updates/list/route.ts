import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { verifyBlogOpsHmac } from '@/lib/blogOpsAuth';

export const dynamic = 'force-dynamic';

type ListBody = {
  postIds?: Array<string | number>;
  page?: number;
  limit?: number;
};

function normalizeUpdateDate(value: string | undefined): string {
  if (!value?.trim()) return '';
  return value.trim().slice(0, 10);
}

export async function POST(request: Request) {
  const verified = await verifyBlogOpsHmac(request);
  if (!verified.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: ListBody;
  try {
    body = JSON.parse(verified.body) as ListBody;
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const postIds = Array.isArray(body.postIds)
    ? body.postIds
        .map((id) => String(id).trim())
        .filter(Boolean)
    : [];
  if (postIds.length === 0) {
    return NextResponse.json({ error: 'postIds er påkrevd' }, { status: 400 });
  }

  const page =
    typeof body.page === 'number' && Number.isFinite(body.page)
      ? Math.max(1, Math.floor(body.page))
      : 1;
  const limit =
    typeof body.limit === 'number' && Number.isFinite(body.limit)
      ? Math.min(200, Math.max(1, Math.floor(body.limit)))
      : 100;

  const payload = await getPayload({ config });

  // Include posts without updates too. Only this signed response carries source events.
  const sourceEvents: Record<string, string | null> = {};
  if (page === 1) {
    const posts = await payload.find({
      collection: 'posts',
      where: { and: [{ id: { in: postIds } }, { _status: { equals: 'published' } }] },
      select: { sourceEvent: true },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    });
    for (const post of posts.docs) sourceEvents[String(post.id)] = post.sourceEvent ?? null;
  }

  const found = await payload.find({
    collection: 'post-updates',
    where: { post: { in: postIds } },
    sort: '-updateDate',
    page,
    limit,
    depth: 0,
    overrideAccess: true,
    pagination: true,
  });

  const docs = (found.docs ?? []).map((row) => {
    const postField = (row as { post?: string | number }).post;
    const postId = postField != null ? String(postField) : '';
    const status = (row as { _status?: string })._status === 'published' ? 'published' : 'draft';
    const visibility =
      (row as { visibility?: string }).visibility === 'hidden' ? 'hidden' : 'visible';
    return {
      postId,
      eventKey: String((row as { eventKey?: string }).eventKey ?? ''),
      eventId: String((row as { eventId?: string }).eventId ?? ''),
      updateDate: normalizeUpdateDate((row as { updateDate?: string }).updateDate),
      status,
      visibility,
      bodyMarkdown: String((row as { bodyMarkdown?: string }).bodyMarkdown ?? ''),
    };
  });

  return NextResponse.json({
    ok: true,
    docs,
    sourceEvents,
    page: found.page ?? page,
    totalPages: found.totalPages ?? 1,
    totalDocs: found.totalDocs ?? docs.length,
  });
}