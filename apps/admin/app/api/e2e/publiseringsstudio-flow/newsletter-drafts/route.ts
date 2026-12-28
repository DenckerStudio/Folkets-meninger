import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';
import {
  applyE2eFlowNewsletterPost,
  e2eFlowNewsletterDraftJson,
} from '@/lib/admin/publishing-studio/e2e-flow-newsletter-mock';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;

  let body: { subject?: string; body_html?: string } = {};
  try {
    body = (await request.json()) as { subject?: string; body_html?: string };
  } catch {
    // behold standard
  }

  const draft = applyE2eFlowNewsletterPost(body);

  return NextResponse.json({
    draft: e2eFlowNewsletterDraftJson(draft, '2026-12-27T12:00:00.000Z'),
  });
}