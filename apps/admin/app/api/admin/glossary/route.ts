import { NextResponse } from 'next/server';
import { handleAdminGlossaryGet, handleAdminGlossaryPost } from '@/lib/admin/glossary/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const result = await handleAdminGlossaryGet(request);
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const result = await handleAdminGlossaryPost(request);
  return NextResponse.json(result.body, { status: result.status });
}