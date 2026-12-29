import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  createSakssokPollDraft,
  sakssokDedicatedIssuePublicUrl,
} from '@/lib/admin/research/sakssok/draft-actions';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ dossierId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { dossierId } = await context.params;
  const result = await createSakssokPollDraft(dossierId?.trim() ?? '');
  if (!result.ok) {
    return NextResponse.json({ message: result.error }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    poll_id: result.pollId,
    issue_id: result.issueId,
    sak_url: sakssokDedicatedIssuePublicUrl(result.issueId),
    poll_admin_url: routes.poll(result.pollId),
  });
}