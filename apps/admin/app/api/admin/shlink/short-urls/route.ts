import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  createShlinkShortUrl,
  loadShlinkShortUrls,
} from '@/lib/admin/shlink/shlink-admin-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await loadShlinkShortUrls();
  if (!result.ok) {
    return NextResponse.json(
      {
        configured: true,
        baseUrl: result.baseUrl,
        error: result.error,
        shortUrls: [],
      },
      { status: 502 },
    );
  }

  return NextResponse.json(result);
}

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

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const longUrl = typeof record.longUrl === 'string' ? record.longUrl : '';
  const customSlug = typeof record.customSlug === 'string' ? record.customSlug : undefined;
  const tagsRaw = record.tags;
  const tags = Array.isArray(tagsRaw)
    ? tagsRaw.filter((tag): tag is string => typeof tag === 'string')
    : undefined;

  const result = await createShlinkShortUrl({ longUrl, customSlug, tags });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.shortUrl, { status: 201 });
}