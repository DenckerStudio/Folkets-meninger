import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { getAdminUserDetail } from '@/lib/admin/users/detail';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  const { id } = await context.params;
  try {
    const detail = await getAdminUserDetail(auth.userId, id);
    if (!detail) {
      return NextResponse.json({ error: 'Bruker ikke funnet' }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    console.error('admin user detail failed', error);
    return NextResponse.json({ error: 'Kunne ikke hente brukerdetaljer' }, { status: 500 });
  }
}