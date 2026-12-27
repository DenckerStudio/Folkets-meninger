import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  parseAdminCommandActionBody,
  runAdminCommandQuickAction,
} from '@/lib/admin/command-search/run-action';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseAdminCommandActionBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await runAdminCommandQuickAction(parsed.actionId, auth.userId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    message: result.message,
    href: result.href,
  });
}