import { NextResponse } from 'next/server';
import {
  handleNewsletterDraftsGet,
  handleNewsletterDraftsPost,
} from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleNewsletterDraftsGet();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const result = await handleNewsletterDraftsPost(request);
  return NextResponse.json(result.body, { status: result.status });
}