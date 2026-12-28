import { NextResponse } from 'next/server';
import { handlePostizOverviewGet } from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handlePostizOverviewGet();
  return NextResponse.json(result.body, { status: result.status });
}