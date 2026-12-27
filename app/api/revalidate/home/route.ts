import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { verifySignedRequest } from '@/lib/cms/hmac';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'REVALIDATE_SECRET is not configured' }, { status: 503 });
  }

  const rawBody = await request.text();
  const timestamp = request.headers.get('x-fm-timestamp');
  const signature = request.headers.get('x-fm-signature');

  if (
    !verifySignedRequest({
      body: rawBody,
      secret,
      timestampHeader: timestamp,
      signatureHeader: signature,
    })
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: { paths?: string[] } = {};
  try {
    payload = JSON.parse(rawBody) as { paths?: string[] };
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const paths = payload.paths?.length ? payload.paths : [routes.home];
  for (const path of paths) {
    if (typeof path === 'string' && path.startsWith('/')) {
      revalidatePath(path);
    }
  }

  return NextResponse.json({ ok: true, revalidated: paths });
}