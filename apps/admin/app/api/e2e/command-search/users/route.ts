import { NextResponse } from 'next/server';
import { ADMIN_COMMAND_E2E_IDS } from '@/lib/admin/command-search/e2e-fixtures';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export const dynamic = 'force-dynamic';

const E2E_USER = {
  userId: ADMIN_COMMAND_E2E_IDS.user,
  email: 'e2e-bruker@example.com',
  firstName: 'E2E',
  lastName: 'Bruker',
  displayName: 'E2E Bruker',
  isAdmin: false,
  subscriptionTier: 'free' as const,
  subscriptionStatus: null,
  subscriptionPeriodEnd: null,
  isDeactivated: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  lastSignInAt: null,
};

export async function GET() {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }

  return NextResponse.json({
    page: 1,
    pageSize: 1,
    total: 1,
    users: [E2E_USER],
  });
}