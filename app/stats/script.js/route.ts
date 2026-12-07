import { proxyToUmami } from '@/lib/analytics/umami-proxy';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyToUmami('/script.js', {
    method: 'GET',
    headers: {
      Accept: request.headers.get('accept') ?? 'application/javascript,*/*',
    },
    cache: 'no-store',
  });
}