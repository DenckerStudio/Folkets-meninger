import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit, getRateLimitPolicy } from '@/lib/rate-limit';
import {
  dashboardIndexRedirect,
  fmWebAdminExternalUrl,
  isPublicDashboardAvstemningPath,
  isPublicDashboardChatPath,
  isPublicDashboardFolketsMeningerPath,
  isPublicDashboardHoringerPath,
  isPublicDashboardInnsiktPath,
  isPublicDashboardSporsmalPath,
  isPublicDashboardTverrsokPath,
  isPublicDashboardValgomatPath,
  isPublicDashboardKalenderPath,
  isPublicDashboardPolitikerPath,
  isPublicDashboardPartikartetPath,
  isPublicDashboardSammenlignPath,
  isPublicDashboardSakPath,
  isPublicDashboardShareImagePath,
  isPublicShareImagePath,
  isPublicDashboardUtforskPath,
  routes,
} from '@/lib/routes';
import { isAdminPath } from '@/lib/admin/nav';
import { refreshSessionCookies, resolveMiddlewareUser } from '@/lib/supabase-middleware';
import { trustedClientIp } from '@/lib/trusted-client-ip';

async function applyRateLimit(request: NextRequest, pathname: string): Promise<NextResponse | null> {
  const ratePolicy = getRateLimitPolicy(pathname, request.method);
  if (!ratePolicy) {
    return null;
  }

  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(`${pathname}:${ip}`, ratePolicy.limit, ratePolicy.windowMs);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const rateLimited = await applyRateLimit(request, pathname);
  if (rateLimited) {
    return rateLimited;
  }

  const indexRedirect = dashboardIndexRedirect(pathname);
  if (indexRedirect) {
    const url = request.nextUrl.clone();
    url.pathname = indexRedirect;
    return NextResponse.redirect(url);
  }

  if (isAdminPath(pathname)) {
    return NextResponse.redirect(
      fmWebAdminExternalUrl(pathname, request.nextUrl.search),
      308,
    );
  }

  if (pathname.startsWith('/api/') || isPublicShareImagePath(pathname)) {
    return NextResponse.next();
  }

  // Share + embed pages are public, but keep the session fresh so an expired
  // token does not make a logged-in voter look logged out.
  if (pathname.startsWith('/del/') || pathname.startsWith('/embed/')) {
    return refreshSessionCookies(request);
  }

  if (
    isPublicDashboardSakPath(pathname) ||
    isPublicDashboardPolitikerPath(pathname) ||
    isPublicDashboardAvstemningPath(pathname) ||
    isPublicDashboardFolketsMeningerPath(pathname) ||
    isPublicDashboardHoringerPath(pathname) ||
    isPublicDashboardKalenderPath(pathname) ||
    isPublicDashboardUtforskPath(pathname) ||
    isPublicDashboardChatPath(pathname) ||
    isPublicDashboardInnsiktPath(pathname) ||
    isPublicDashboardSporsmalPath(pathname) ||
    isPublicDashboardTverrsokPath(pathname) ||
    isPublicDashboardValgomatPath(pathname) ||
    isPublicDashboardSammenlignPath(pathname) ||
    isPublicDashboardPartikartetPath(pathname)
  ) {
    return refreshSessionCookies(request);
  }

  const isDashboard = pathname === routes.dashboard || pathname.startsWith(`${routes.dashboard}/`);
  if (!isDashboard) {
    return NextResponse.next();
  }

  const { user, response, supabase } = await resolveMiddlewareUser(request);
  if (!user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = routes.login;
    // Preserve query (e.g. ?sak=&chat=1) so post-login can reopen context.
    loginUrl.search = '';
    loginUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/vote/:path*',
    '/api/sak/:path*/ai-summary',
    '/api/sak/:path*/impact',
    '/api/sak/:path*/knowledge',
    '/api/opinions/:path*',
    '/api/feedback',
    '/api/contact',
    '/api/newsletter/subscribe',
    '/api/suggestions',
    '/api/suggestions/:path*',
    '/api/chat',
    '/api/chat/:path*',
    '/api/dashboard/utforsk/issue-search',
    '/api/dashboard/sammenlign',
    '/api/dashboard/partikartet',
    '/api/byok',
    '/api/polls',
    '/del/:path*',
    '/embed/:path*',
    '/api/stemme-plus/checkout',
    '/api/stemme-plus/portal',
  ],
};
