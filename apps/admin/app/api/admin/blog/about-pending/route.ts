import { NextResponse } from 'next/server';
import {
  handleAboutBlogPendingAction,
  handleAboutBlogPendingList,
} from '@/lib/blog/about-blog-pending-api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleAboutBlogPendingList();
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: Request) {
  const result = await handleAboutBlogPendingAction(request);
  return NextResponse.json(result.body, { status: result.status });
}