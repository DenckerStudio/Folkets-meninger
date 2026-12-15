import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  parseValgomatPastanderAdminListQuery,
  parseValgomatPastanderCreateBody,
} from '@/lib/valgomat/party-positions/pastander-admin-schema';
import {
  createValgomatPastandForAdmin,
  listValgomatPastanderForAdmin,
} from '@/lib/valgomat/party-positions/pastander-admin-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const parsed = parseValgomatPastanderAdminListQuery({
    aktiv: url.searchParams.get('aktiv') ?? undefined,
    stortinget_issue_id: url.searchParams.get('stortinget_issue_id') ?? undefined,
    q: url.searchParams.get('q') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
    offset: url.searchParams.get('offset') ?? undefined,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await listValgomatPastanderForAdmin(parsed.input);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.payload);
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseValgomatPastanderCreateBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await createValgomatPastandForAdmin(parsed.input);
  if (!result.ok) {
    const status = result.code === 'validation' ? 400 : 500;
    return NextResponse.json({ error: result.code, message: result.message }, { status });
  }

  return NextResponse.json({ ok: true, item: result.item }, { status: 201 });
}