import { NextResponse } from 'next/server';
import { isImgproxyAllowedSourceUrl } from '@/lib/imgproxy/allowed-hosts';
import { getImgproxyConfig, IMGPROXY_DEFAULT_QUALITY } from '@/lib/imgproxy/config';
import {
  buildImgproxyProcessingPath,
  parseImgproxyQueryDimensions,
  pickImgproxyFormatFromAccept,
} from '@/lib/imgproxy/processing';
import { buildSignedImgproxyUrl } from '@/lib/imgproxy/sign';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

const PASSTHROUGH_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';
const PROXY_CACHE = 'public, max-age=31536000, immutable';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const source = url.searchParams.get('url')?.trim();
  if (!source) {
    return NextResponse.json({ error: 'Mangler bilde-URL' }, { status: 400 });
  }

  if (!isImgproxyAllowedSourceUrl(source)) {
    return NextResponse.json({ error: 'Bildekilde er ikke tillatt' }, { status: 400 });
  }

  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(`img:${ip}`, 120, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  const qualityRaw = url.searchParams.get('q');
  const quality = qualityRaw ? Number(qualityRaw) : IMGPROXY_DEFAULT_QUALITY;
  const dims = parseImgproxyQueryDimensions(
    url.searchParams.get('w'),
    url.searchParams.get('h'),
    1200,
  );

  const imgproxy = getImgproxyConfig();
  if (!imgproxy) {
    return NextResponse.redirect(source, {
      status: 302,
      headers: { 'Cache-Control': PASSTHROUGH_CACHE },
    });
  }

  const format = pickImgproxyFormatFromAccept(request.headers.get('accept'));
  const path = buildImgproxyProcessingPath(source, {
    width: dims.width,
    height: dims.height,
    quality,
    format: format === 'auto' ? undefined : format,
  });

  const signed = buildSignedImgproxyUrl(
    imgproxy.baseUrl,
    path,
    imgproxy.keyHex,
    imgproxy.saltHex,
  );

  try {
    const upstream = await fetch(signed, {
      headers: {
        Accept: request.headers.get('accept') ?? 'image/avif,image/webp,image/*,*/*;q=0.8',
      },
      cache: 'force-cache',
      next: { revalidate: 86400 },
    });

    if (!upstream.ok) {
      return NextResponse.redirect(source, {
        status: 302,
        headers: { 'Cache-Control': 'public, max-age=300' },
      });
    }

    const contentType = upstream.headers.get('content-type') ?? 'image/*';
    const body = await upstream.arrayBuffer();

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': PROXY_CACHE,
        Vary: 'Accept',
      },
    });
  } catch {
    return NextResponse.redirect(source, {
      status: 302,
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  }
}