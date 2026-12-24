import { NextResponse } from 'next/server';
import { handlePublishingStudioCapabilitiesGet } from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handlePublishingStudioCapabilitiesGet();
  return NextResponse.json(result.body, { status: result.status });
}