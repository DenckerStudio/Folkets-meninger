import { NextResponse } from 'next/server';
import { ADMIN_COMMAND_E2E_IDS } from '@/lib/admin/command-search/e2e-fixtures';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';
import type { AdminUserDetail } from '@/lib/admin/users/detail';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

const E2E_DETAIL: AdminUserDetail = {
  user: {
    userId: ADMIN_COMMAND_E2E_IDS.user,
    email: 'e2e-bruker@example.com',
    firstName: 'E2E',
    lastName: 'Bruker',
    displayName: 'E2E Bruker',
    isAdmin: false,
    subscriptionTier: 'free',
    subscriptionStatus: null,
    subscriptionPeriodEnd: null,
    isDeactivated: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    lastSignInAt: null,
  },
  inquiries: { innspill: [], kontakt: [] },
  activity: { pollVotesApprox: null, opinionsApprox: null },
  stemmePlusSupport: { pool: null, breakdown: null, dataMissing: false },
};

export async function GET(_request: Request, context: RouteContext) {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }

  const { id } = await context.params;
  if (id !== ADMIN_COMMAND_E2E_IDS.user) {
    return NextResponse.json({ error: 'Bruker ikke funnet' }, { status: 404 });
  }

  return NextResponse.json(E2E_DETAIL);
}