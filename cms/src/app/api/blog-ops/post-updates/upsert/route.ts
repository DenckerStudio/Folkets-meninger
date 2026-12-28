import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { verifyBlogOpsHmac } from '@/lib/blogOpsAuth';
import { blogOpsPostUpdatesUpsertHandler } from './handler';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const verified = await verifyBlogOpsHmac(request);
  if (!verified.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(verified.body);
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const payload = await getPayload({ config });
  const result = await blogOpsPostUpdatesUpsertHandler(body as Parameters<typeof blogOpsPostUpdatesUpsertHandler>[0], payload);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.body);
}