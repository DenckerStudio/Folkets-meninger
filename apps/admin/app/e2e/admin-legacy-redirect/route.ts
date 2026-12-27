import { NextRequest, NextResponse } from 'next/server';
import { resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (process.env.FM_ADMIN_NAV_E2E !== '1') {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const path = request.nextUrl.searchParams.get('path')?.trim();
  if (!path) {
    return NextResponse.json({ error: 'missing_path' }, { status: 400 });
  }

  const rawSearch = request.nextUrl.searchParams.get('search')?.trim() ?? '';
  const search = rawSearch
    ? rawSearch.startsWith('?')
      ? rawSearch
      : `?${rawSearch}`
    : '';

  const destination = resolveAdminLegacyRedirect(path, search);

  return NextResponse.json({ path, search, destination });
}