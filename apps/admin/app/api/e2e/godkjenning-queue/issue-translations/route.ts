import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import {
  e2eDismissTranslation,
  e2eListTranslations,
  e2ePublishTranslation,
} from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const publishSchema = z
  .object({
    issueId: z.string().trim().min(1).max(40),
    lang: z.enum(['nn', 'en']),
    published: z.literal(true),
  })
  .strict();

const dismissSchema = z
  .object({
    action: z.literal('dismiss'),
    issueId: z.string().trim().min(1).max(40),
    lang: z.enum(['nn', 'en']),
  })
  .strict();

const patchSchema = z.union([publishSchema, dismissSchema]);

export async function GET() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  return NextResponse.json({ items: e2eListTranslations() });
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

  if ('action' in parsed.data && parsed.data.action === 'dismiss') {
    const result = e2eDismissTranslation(parsed.data.issueId, parsed.data.lang);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, skipped: result.skipped === true });
  }

  const result = e2ePublishTranslation(parsed.data.issueId, parsed.data.lang);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, skipped: result.skipped === true });
}