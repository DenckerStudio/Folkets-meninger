import { NextResponse } from 'next/server';
import {
  handleOrdVsHandlingDraftGet,
  handleOrdVsHandlingDraftPatch,
} from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await handleOrdVsHandlingDraftGet(id);
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const result = await handleOrdVsHandlingDraftPatch(id, request);
  return NextResponse.json(result.body, { status: result.status });
}