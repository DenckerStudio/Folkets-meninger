import { NextResponse } from 'next/server';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';
import {
  adminQuickActionHref,
  isAdminCommandQuickActionId,
} from '@/lib/admin/command-search/quick-actions';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const action =
    body && typeof body === 'object' && typeof (body as { action?: string }).action === 'string'
      ? (body as { action: string }).action.trim()
      : '';

  if (!isAdminCommandQuickActionId(action)) {
    return NextResponse.json({ error: 'Ukjent handling' }, { status: 400 });
  }

  if (action === 'shlink-open') {
    const canonical = adminQuickActionHref('shlink-open') ?? '';
    const params = new URLSearchParams({
      navigasjon: 'handling',
      handling: 'kortlenker',
    });
    if (canonical) params.set('canonical', canonical);
    return NextResponse.json({
      ok: true,
      message: 'E2E: åpner kortlenker.',
      href: `/e2e/admin-command-menu?${params.toString()}`,
    });
  }

  if (action === 'weekly-newsletter-draft') {
    return NextResponse.json({
      ok: true,
      message: 'E2E: nyhetsbrev-utkast simulert.',
      href: '/e2e/admin-command-menu?navigasjon=handling&handling=nyhetsbrev',
    });
  }

  if (action === 'revalidate-home') {
    return NextResponse.json({
      ok: false,
      error: 'E2E: simulert forside-feil (for dialog-test).',
    }, { status: 503 });
  }

  return NextResponse.json({ error: 'Ukjent handling' }, { status: 400 });
}