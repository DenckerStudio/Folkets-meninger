import { NextResponse } from 'next/server';
import {
  handleOrdVsHandlingDraftsGet,
  handleOrdVsHandlingDraftsPost,
} from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleOrdVsHandlingDraftsGet();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const result = await handleOrdVsHandlingDraftsPost(request);
  return NextResponse.json(result.body, { status: result.status });
}