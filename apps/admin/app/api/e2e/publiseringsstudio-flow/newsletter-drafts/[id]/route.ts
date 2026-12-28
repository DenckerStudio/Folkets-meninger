import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';
import type { E2eFlowNewsletterWorkflowStatus } from '@/lib/admin/publishing-studio/e2e-flow-newsletter-mock';
import {
  applyE2eFlowNewsletterPatch,
  e2eFlowNewsletterDraftJson,
  getE2eFlowNewsletterDraft,
} from '@/lib/admin/publishing-studio/e2e-flow-newsletter-mock';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;
  const { id } = await context.params;
  const draft = getE2eFlowNewsletterDraft(id);

  return NextResponse.json({
    draft: e2eFlowNewsletterDraftJson(draft, '2026-12-27T12:00:00.000Z'),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;
  const { id } = await context.params;

  let workflowStatus: E2eFlowNewsletterWorkflowStatus | undefined;
  try {
    const json = (await request.json()) as { workflow_status?: string };
    if (json.workflow_status === 'godkjent') workflowStatus = 'godkjent';
    if (json.workflow_status === 'draft') workflowStatus = 'draft';
    if (json.workflow_status === 'til_godkjenning') workflowStatus = 'til_godkjenning';
  } catch {
    // behold lagret status
  }

  const draft = applyE2eFlowNewsletterPatch(id, workflowStatus);

  return NextResponse.json({
    draft: e2eFlowNewsletterDraftJson(draft, '2026-12-27T12:01:00.000Z'),
  });
}