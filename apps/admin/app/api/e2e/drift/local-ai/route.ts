import { NextResponse } from 'next/server';
import { adminDriftE2eLocalAi } from '@/lib/admin/drift/e2e-fixtures';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminDriftE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(adminDriftE2eLocalAi);
}