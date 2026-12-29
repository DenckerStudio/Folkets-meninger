import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';
import { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await request.json()) as { mode?: string };
  if (body.mode !== 'draft') {
    return NextResponse.json({ error: 'Kun utkast-modus støttes i E2E.' }, { status: 400 });
  }

  return NextResponse.json({
    message: 'Utkast sendt til Postiz (E2E-mock).',
    draft: {
      id,
      channel: 'x',
      workflowStatus: 'godkjent',
      bodyText: 'E2E Postiz',
      linkUrl: `${DEFAULT_SHLINK_BASE_URL}/e2e`,
      hashtags: [],
      relatedKind: null,
      relatedId: null,
      relatedTitle: null,
      scheduledAt: null,
      postizDraftRef: 'postiz-e2e-mock',
      generationFingerprint: null,
      autoSourceKind: null,
      internalFactReceipt: {},
      updatedAt: '2026-12-27T12:02:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}