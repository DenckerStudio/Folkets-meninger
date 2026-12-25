import { NextResponse } from 'next/server';
import { handleOrdVsHandlingCmsExportPost } from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await handleOrdVsHandlingCmsExportPost(id);
  return NextResponse.json(result.body, { status: result.status });
}