import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  isValgomatPartyPositionAdminAction,
  parseValgomatPartyPositionActionBody,
} from '@/lib/valgomat/party-positions/admin-schema';
import { applyValgomatPartyPositionAdminAction } from '@/lib/valgomat/party-positions/admin-service';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string; action: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id, action } = await context.params;
  if (!id?.trim() || !isValgomatPartyPositionAdminAction(action)) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsedBody = parseValgomatPartyPositionActionBody(body);
  if (!parsedBody.ok) {
    return NextResponse.json({ error: parsedBody.error }, { status: 400 });
  }

  const result = await applyValgomatPartyPositionAdminAction(
    id.trim(),
    action,
    auth.userId,
    parsedBody.input,
  );

  if (!result.ok) {
    const status =
      result.code === 'not_found'
        ? 404
        : result.code === 'validation'
          ? 400
          : result.code === 'conflict'
            ? 409
            : 500;
    return NextResponse.json({ error: result.code, message: result.message }, { status });
  }

  return NextResponse.json({ ok: true, status: result.status });
}