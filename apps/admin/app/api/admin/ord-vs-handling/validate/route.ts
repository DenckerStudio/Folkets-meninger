import { NextResponse } from 'next/server';
import { handleOrdVsHandlingValidatePost } from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const result = await handleOrdVsHandlingValidatePost(request);
  return NextResponse.json(result.body, { status: result.status });
}