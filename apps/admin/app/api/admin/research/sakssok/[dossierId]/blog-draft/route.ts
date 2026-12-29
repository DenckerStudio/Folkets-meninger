import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { createSakssokBlogDraft } from '@/lib/admin/research/sakssok/draft-actions';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ dossierId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { dossierId } = await context.params;
  const result = await createSakssokBlogDraft(dossierId?.trim() ?? '');
  if (!result.ok) {
    return NextResponse.json({ message: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, slug: result.slug });
}