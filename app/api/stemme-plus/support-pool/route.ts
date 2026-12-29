import { NextResponse } from 'next/server';
import {
  isSupportPoolE2eFixtureEnabled,
  SUPPORT_POOL_E2E_FIXTURE_POOL,
} from '@/lib/stemme-plus/support-pool-e2e-fixture';
import { fetchActiveSupportPool } from '@/lib/stemme-plus/support-pool-fetch';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (isSupportPoolE2eFixtureEnabled()) {
    return NextResponse.json({ pool: SUPPORT_POOL_E2E_FIXTURE_POOL });
  }

  try {
    const supabase = await getServerSupabase();
    const pool = await fetchActiveSupportPool(supabase);
    return NextResponse.json({ pool });
  } catch (error) {
    console.error('[support-pool] fetch failed', error);
    return NextResponse.json({ error: 'Kunne ikke hente støttemål' }, { status: 500 });
  }
}