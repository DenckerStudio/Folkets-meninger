import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parsePublishedBlogPostsQueryBody } from '@/lib/blog/ops-post-update-payload';
import { listPublishedBlogPostsForOps } from '@/lib/blog/post-update-service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = parsePublishedBlogPostsQueryBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await listPublishedBlogPostsForOps({
      page: parsed.page,
      limit: parsed.limit,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      posts: result.posts,
      page: result.page,
      totalPages: result.totalPages,
      totalDocs: result.totalDocs,
    });
  } catch (error) {
    console.error('[ops/blog/published-posts]', error);
    return NextResponse.json({ error: 'Uventet serverfeil ved henting av innlegg' }, { status: 500 });
  }
}