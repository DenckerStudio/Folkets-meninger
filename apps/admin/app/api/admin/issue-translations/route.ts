import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';
import { e2eListTranslations } from '@/lib/admin/godkjenning/e2e-queue-store';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    issueId: z.string().trim().min(1).max(40),
    lang: z.enum(['nn', 'en']),
    published: z.boolean(),
  })
  .strict();

export async function GET() {
  if (isGodkjenningQueueE2eMode()) {
    return NextResponse.json({ items: e2eListTranslations() });
  }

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

  if (!parsed.data.published) {
    return NextResponse.json(
      { error: 'Avpublisering støttes ikke fra utkastkøen.' },
      { status: 400 },
    );
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_translations')
    .update({ published: true })
    .eq('issue_id', parsed.data.issueId)
    .eq('lang', parsed.data.lang)
    .eq('published', false)
    .select('issue_id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/issue-translations] publish failed', error);
    return NextResponse.json({ error: 'Kunne ikke godkjenne oversettelsen.' }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  return NextResponse.json({ ok: true });
}