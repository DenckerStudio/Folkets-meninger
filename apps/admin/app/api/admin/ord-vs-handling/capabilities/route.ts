import { NextResponse } from 'next/server';
import { handleOrdVsHandlingCapabilitiesGet } from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleOrdVsHandlingCapabilitiesGet();
  return NextResponse.json(result.body, { status: result.status });
}