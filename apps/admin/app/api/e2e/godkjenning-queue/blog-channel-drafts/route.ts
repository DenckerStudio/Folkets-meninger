import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { e2eRunBlogChannelDraftAction } from '@/lib/admin/godkjenning/e2e-blog-channel-drafts';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  action: z.enum(['some', 'shlink', 'newsletter']),
  postId: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
});

export async function POST(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const result = e2eRunBlogChannelDraftAction(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.result);
}