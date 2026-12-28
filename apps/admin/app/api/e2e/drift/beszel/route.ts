import { NextResponse } from 'next/server';
import { adminDriftE2eBeszel, adminDriftE2eBeszelFailure } from '@/lib/admin/drift/e2e-fixtures';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isAdminDriftE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const url = new URL(request.url);
  if (url.searchParams.get('fail') === '1') {
    return NextResponse.json(adminDriftE2eBeszelFailure);
  }
  return NextResponse.json(adminDriftE2eBeszel);
}