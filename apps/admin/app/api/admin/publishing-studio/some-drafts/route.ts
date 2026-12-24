import { NextResponse } from 'next/server';
import {
  handleSomeDraftsGet,
  handleSomeDraftsPost,
} from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleSomeDraftsGet();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const result = await handleSomeDraftsPost(request);
  return NextResponse.json(result.body, { status: result.status });
}