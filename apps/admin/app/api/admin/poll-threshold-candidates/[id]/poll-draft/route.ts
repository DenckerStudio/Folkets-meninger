import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { createPollThresholdOneClickDraft } from '@/lib/admin/poll-threshold/one-click-poll-draft';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const candidateId = id?.trim();
  if (!candidateId) {
    return NextResponse.json({ error: 'Mangler kandidat-id' }, { status: 400 });
  }

  const result = await createPollThresholdOneClickDraft({
    candidateId,
    adminUserId: auth.userId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    created: result.created,
    pollId: result.pollId,
    issueId: result.issueId,
    adminUrl: result.adminUrl,
    godkjenningUrl: result.godkjenningUrl,
    message: result.message,
  });
}