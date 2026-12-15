import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { parseValgomatPastanderUpdateBody } from '@/lib/valgomat/party-positions/pastander-admin-schema';
import { updateValgomatPastandForAdmin } from '@/lib/valgomat/party-positions/pastander-admin-service';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseValgomatPastanderUpdateBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await updateValgomatPastandForAdmin(id.trim(), parsed.input);
  if (!result.ok) {
    const status =
      result.code === 'not_found' ? 404 : result.code === 'validation' ? 400 : 500;
    return NextResponse.json({ error: result.code, message: result.message }, { status });
  }

  return NextResponse.json({ ok: true, item: result.item });
}