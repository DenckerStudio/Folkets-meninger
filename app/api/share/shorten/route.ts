import { NextResponse } from 'next/server';
import { validateAllowedShareUrl } from '@/lib/share/allowed-share-url';
import { shortenShareUrl } from '@/lib/share/shlink-shorten.server';

type ShortenBody = {
  url?: unknown;
  tag?: unknown;
};

export async function POST(request: Request) {
  let body: ShortenBody;
  try {
    body = (await request.json()) as ShortenBody;
  } catch {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const url = typeof body.url === 'string' ? body.url : '';
  const validated = validateAllowedShareUrl(url);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.reason }, { status: 400 });
  }

  const tag = typeof body.tag === 'string' && body.tag.trim() ? body.tag.trim() : undefined;
  const result = await shortenShareUrl(validated.normalized, tag ? [tag] : []);
  return NextResponse.json(result);
}