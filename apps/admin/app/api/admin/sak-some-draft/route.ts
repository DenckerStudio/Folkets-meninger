import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { createSakSomeDraftForAdmin } from '@/lib/admin/sak-poll/some-draft-from-sak';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as {
    issueId?: string;
    title?: string;
  } | null;
  const issueId = typeof body?.issueId === 'string' ? body.issueId.trim() : '';
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!issueId) {
    return NextResponse.json({ error: 'Mangler saks-id' }, { status: 400 });
  }

  const result = await createSakSomeDraftForAdmin({
    issueId,
    sakTitle: title || `Sak ${issueId}`,
    adminUserId: auth.userId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    created: result.created,
    draftId: result.draftId,
    adminUrl: result.adminUrl,
    godkjenningUrl: result.godkjenningUrl,
    message: result.message,
  });
}