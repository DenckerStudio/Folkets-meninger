import { NextResponse } from 'next/server';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { listResearchLifecycle } from '@/lib/blog/research-lifecycle';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 16_384) throw new Error('Request too large');
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Ugyldig forespørsel.' }, { status: 400, headers });
  }
  const result = await listResearchLifecycle(
    body && typeof body === 'object' && 'requestIds' in body ? body.requestIds : null,
  );
  return result.ok ? NextResponse.json({ docs: result.docs }, { headers })
    : NextResponse.json({ error: result.error }, { status: result.status, headers });
}
