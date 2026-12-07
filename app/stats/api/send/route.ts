import { proxyToUmami } from '@/lib/analytics/umami-proxy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.arrayBuffer();
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  const userAgent = request.headers.get('user-agent');
  if (userAgent) {
    headers.set('user-agent', userAgent);
  }

  return proxyToUmami('/api/send', {
    method: 'POST',
    headers,
    body,
    cache: 'no-store',
  });
}