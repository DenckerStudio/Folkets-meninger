import { NextResponse } from 'next/server';
import { z } from 'zod';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import { e2eListInnspill } from '@/lib/admin/henvendelser/e2e-store';

export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    id: z.string(),
    kind: z.enum(['blog', 'poll']),
  })
  .strict();

export async function POST(request: Request) {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }
  const row = e2eListInnspill({ workflow: 'all', page: 1, pageSize: 50 }).items.find(
    (item) => item.id === parsed.data.id,
  );
  if (!row) {
    return NextResponse.json({ error: 'Innspillet ble ikke funnet' }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    kind: parsed.data.kind,
    godkjenningUrl:
      parsed.data.kind === 'blog'
        ? godkjenningHref('blogginnlegg')
        : godkjenningHref('avstemningsutkast'),
  });
}