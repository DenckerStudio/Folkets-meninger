import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import {
  e2eAboutPendingDraftsFiltered,
  e2ePatchAboutPending,
} from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    action: z.enum(['publish', 'discard']),
    share_on_bluesky: z.boolean().optional(),
  })
  .strict();

export async function GET() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  return NextResponse.json({
    cms_configured: true,
    drafts: e2eAboutPendingDraftsFiltered(),
  });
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
    return NextResponse.json({ message: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const result = e2ePatchAboutPending(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ message: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, message: 'E2E ok' });
}