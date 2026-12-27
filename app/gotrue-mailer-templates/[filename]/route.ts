import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import type { AuthSupabaseOtpTemplateId } from '@/lib/email/auth-supabase/subjects';
import {
  authSupabaseOtpTemplatePath,
  isAuthSupabaseOtpTemplateFilename,
} from '@/lib/email/auth-supabase/template-files';

export const dynamic = 'force-dynamic';

const CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=300',
  'X-Robots-Tag': 'noindex',
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
): Promise<NextResponse> {
  const { filename } = await context.params;
  if (!isAuthSupabaseOtpTemplateFilename(filename)) {
    return new NextResponse('Not found', { status: 404 });
  }

  const templateId = filename.slice(0, -'.html'.length) as AuthSupabaseOtpTemplateId;
  try {
    const body = await readFile(authSupabaseOtpTemplatePath(templateId), 'utf8');
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        ...CACHE_HEADERS,
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}