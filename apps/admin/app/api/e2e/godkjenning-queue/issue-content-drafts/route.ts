import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import {
  e2eListIssueContentDrafts,
  e2ePatchIssueContentDraft,
} from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const publishSchema = z
  .object({
    issueId: z.string().trim().min(1).max(40),
    published: z.boolean(),
  })
  .strict();

const dismissSchema = z
  .object({
    action: z.literal('dismiss_queue'),
    issueId: z.string().trim().min(1).max(40),
  })
  .strict();

const patchSchema = z.union([publishSchema, dismissSchema]);

export async function GET() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;
  return NextResponse.json({ items: e2eListIssueContentDrafts() });
}

export async function PATCH(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  if ('action' in parsed.data) {
    const result = e2ePatchIssueContentDraft(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  }

  const result = e2ePatchIssueContentDraft(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}