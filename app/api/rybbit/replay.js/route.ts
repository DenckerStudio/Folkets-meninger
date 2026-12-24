import { proxyToRybbit } from '@/lib/analytics/rybbit-proxy';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyToRybbit('/api/replay.js', request);
}