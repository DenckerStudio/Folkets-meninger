import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { deactivateValgomatPastandForAdmin } from '@/lib/valgomat/party-positions/pastander-admin-service';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const result = await deactivateValgomatPastandForAdmin(id.trim());
  if (!result.ok) {
    const status = result.code === 'not_found' ? 404 : 500;
    return NextResponse.json({ error: result.code, message: result.message }, { status });
  }

  return NextResponse.json({ ok: true, item: result.item });
}