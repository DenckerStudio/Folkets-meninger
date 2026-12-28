import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  runBlogApprovalChannelAction,
  type BlogApprovalChannelAction,
} from '@/lib/admin/blog-approval-channel-drafts';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  action: z.enum(['some', 'shlink', 'newsletter']),
  postId: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().optional().default(''),
  bodyMarkdown: z.string().optional().default(''),
  factReceipt: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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

  const action = parsed.data.action as BlogApprovalChannelAction;
  const result = await runBlogApprovalChannelAction({
    action,
    adminUserId: auth.userId,
    draft: {
      id: parsed.data.postId,
      slug: parsed.data.slug,
      title: parsed.data.title,
      excerpt: parsed.data.excerpt,
      bodyMarkdown: parsed.data.bodyMarkdown,
      factReceipt: parsed.data.factReceipt ?? null,
    },
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}