import { NextResponse } from 'next/server';

export const dynamic = 'force-static';
export const revalidate = false;

/** Offentlig helsesjekk for Coolify / load balancer (ingen data). */
export function GET() {
  return NextResponse.json({ ok: true }, { status: 200 });
}