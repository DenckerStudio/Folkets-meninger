import { NextResponse } from 'next/server';
import { handleSomeMotorGeneratePost } from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

/**
 * Idempotent SoMe-motor (kun lokale utkast).
 *
 * Auth (ett av):
 * - `x-cron-secret: $CRON_SECRET` (n8n)
 * - `x-cms-agent-key: $CMS_AGENT_API_KEY` eller `Authorization: Bearer $CMS_AGENT_API_KEY`
 * - Innlogget fm-admin (manuell knapp i Publiseringsstudio)
 */
export async function POST(request: Request) {
  const result = await handleSomeMotorGeneratePost(request);
  return NextResponse.json(result.body, { status: result.status });
}