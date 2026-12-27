import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { filterAllowedRevalidatePaths } from '@/lib/admin/revalidate/allowed-paths';
import { verifySignedRequest } from '@/lib/cms/hmac';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'REVALIDATE_SECRET is not configured' }, { status: 503 });
  }

  const rawBody = await request.text();
  const timestamp = request.headers.get('x-fm-timestamp');
  const signature = request.headers.get('x-fm-signature');

  if (!verifySignedRequest({ body: rawBody, secret, timestampHeader: timestamp, signatureHeader: signature })) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: { slug?: string; tags?: string[]; paths?: string[] } = {};
  try {
    payload = JSON.parse(rawBody) as { slug?: string; tags?: string[]; paths?: string[] };
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const paths = filterAllowedRevalidatePaths(
    (payload.paths ?? []).filter((path): path is string => typeof path === 'string'),
  );
  if ((payload.paths?.length ?? 0) > 0 && paths.length === 0) {
    return NextResponse.json({ error: 'Ugyldige paths' }, { status: 400 });
  }

  const pathsOnly =
    paths.length > 0 && payload.slug === undefined && payload.tags === undefined;
  const tags = pathsOnly ? [] : payload.tags?.length ? payload.tags : ['blog'];

  for (const path of paths) {
    revalidatePath(path);
  }
  for (const tag of tags) {
    revalidateTag(tag);
  }
  if (payload.slug) {
    revalidateTag(`blog:${payload.slug}`);
  }

  return NextResponse.json({ ok: true, revalidated: { tags, paths } });
}
