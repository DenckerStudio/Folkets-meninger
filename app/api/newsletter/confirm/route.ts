import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { confirmNewsletterSubscription } from '@/lib/newsletter/service';
import { routes } from '@/lib/routes';
import { absoluteUrl } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

function redirectTo(path: string): NextResponse {
  return NextResponse.redirect(absoluteUrl(path), 302);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token')?.trim() ?? '';

  if (!token || token.length > 256) {
    return redirectTo(routes.newsletterInvalid);
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return redirectTo(routes.newsletterInvalid);
  }

  const service = getServiceSupabase();

  try {
    const result = await confirmNewsletterSubscription(service, token);
    switch (result) {
      case 'confirmed':
        return redirectTo(routes.newsletterConfirmed);
      case 'expired':
      case 'invalid':
        return redirectTo(routes.newsletterInvalid);
      default: {
        const _exhaustive: never = result;
        return redirectTo(routes.newsletterInvalid);
      }
    }
  } catch (err) {
    console.error(
      '[newsletter] confirm failed',
      err instanceof Error ? err.message : err,
    );
    return redirectTo(routes.newsletterInvalid);
  }
}