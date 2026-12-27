import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadFormbricksAdminCapabilities } from '@/lib/admin/formbricks/capabilities';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  return NextResponse.json(loadFormbricksAdminCapabilities());
}