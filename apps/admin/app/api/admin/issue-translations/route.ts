import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  dismissIssueTranslationFromQueue,
  listIssueTranslationsForAdmin,
  publishIssueTranslationForAdmin,
} from '@/lib/issue-translations/admin-service';

export const dynamic = 'force-dynamic';

const publishSchema = z
  .object({
    action: z.literal('publish').optional(),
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
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  try {
    const items = await listIssueTranslationsForAdmin();
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke hente oversettelser.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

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
    const result = await dismissIssueTranslationFromQueue(
      parsed.data.issueId,
      parsed.data.lang,
    );
    if (!result.ok) {
      return NextResponse.json({ error: 'Kunne ikke avvise oversettelsen.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, skipped: result.skipped === true });
  }

  const result = await publishIssueTranslationForAdmin(
    parsed.data.issueId,
    parsed.data.lang,
  );
  if (!result.ok) {
    return NextResponse.json({ error: 'Kunne ikke godkjenne oversettelsen.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, skipped: result.skipped === true });
}