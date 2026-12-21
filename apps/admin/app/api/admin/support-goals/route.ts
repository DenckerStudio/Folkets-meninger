import { NextResponse } from 'next/server';
import { handleSupportGoalsGet, handleSupportGoalsPost } from '@/lib/admin/support-goals/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const result = await handleSupportGoalsGet(request);
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const result = await handleSupportGoalsPost(request);
  return NextResponse.json(result.body, { status: result.status });
}