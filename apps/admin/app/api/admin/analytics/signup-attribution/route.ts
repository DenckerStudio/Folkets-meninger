import { NextResponse } from 'next/server';
import { getSignupAttributionAggregatesForAdmin } from '@/lib/admin/analytics/signup-attribution';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await getSignupAttributionAggregatesForAdmin();
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 403 });
  }
  return NextResponse.json(result);
}