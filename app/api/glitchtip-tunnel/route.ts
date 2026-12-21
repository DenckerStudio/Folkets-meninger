import { NextResponse } from 'next/server';
import { handleGlitchtipTunnelPost } from '@/lib/glitchtip/tunnel';

export const dynamic = 'force-dynamic';

const UPSTREAM_TIMEOUT_MS = 3000;

export async function POST(request: Request) {
  const result = await handleGlitchtipTunnelPost(request, {
    fetchImpl: fetch,
    serverDsnRaw: process.env.GLITCHTIP_DSN,
    timeoutMs: UPSTREAM_TIMEOUT_MS,
  });

  switch (result.kind) {
    case 'noop':
      return new NextResponse(null, { status: result.status });
    case 'forwarded':
      return new NextResponse(null, { status: result.status });
    case 'error':
      return new NextResponse(result.body ?? null, { status: result.status });
    default: {
      const _exhaustive: never = result;
      return _exhaustive;
    }
  }
}