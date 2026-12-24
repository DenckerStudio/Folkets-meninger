import { proxyToRybbit } from '@/lib/analytics/rybbit-proxy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  return proxyToRybbit('/api/identify', request);
}