import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevWeeklyGeneratePost } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

/**
 * Ukentlig generator (fredag 08:00 Europe/Oslo via Coolify).
 * Auth: x-cron-secret, x-cms-agent-key eller innlogget admin.
 */
export async function POST(request: Request) {
  const result = await handleNyhetsbrevWeeklyGeneratePost(request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}