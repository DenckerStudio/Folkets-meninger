import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import { createDraftFromSiteFeedback } from '@/lib/admin/henvendelser/content-drafts';
import { getSiteFeedbackForAdminById } from '@/lib/admin/site-feedback/service';

export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    id: z.string().uuid(),
    kind: z.enum(['blog', 'poll']),
  })
  .strict();

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const row = await getSiteFeedbackForAdminById(parsed.data.id);
  if (!row) {
    return NextResponse.json({ error: 'Innspillet ble ikke funnet' }, { status: 404 });
  }

  const result = await createDraftFromSiteFeedback({
    row,
    kind: parsed.data.kind,
    adminUserId: auth.userId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    kind: result.kind,
    adminUrl: result.adminUrl,
    godkjenningUrl: result.godkjenningUrl,
  });
}