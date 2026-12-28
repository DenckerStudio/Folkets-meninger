import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseCreateBlogPostUpdateBody } from '@/lib/blog/ops-post-update-payload';
import { applyBlogPostUpdateFromOps } from '@/lib/blog/post-update-service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseCreateBlogPostUpdateBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await applyBlogPostUpdateFromOps(parsed.input);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, ...(result.slug ? { slug: result.slug } : {}) },
        { status: result.status },
      );
    }

    return NextResponse.json({
      ok: true,
      slug: result.slug,
      eventKey: result.eventKey,
      published: result.published,
      created: result.created,
      skippedHidden: result.skippedHidden,
      adminUrl: result.adminUrl,
    });
  } catch (error) {
    console.error('[ops/blog/post-updates]', error);
    return NextResponse.json({ error: 'Uventet serverfeil ved lagring av oppdatering' }, { status: 500 });
  }
}