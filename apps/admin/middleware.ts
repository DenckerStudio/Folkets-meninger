import { NextResponse, type NextRequest } from 'next/server';
import {
  FM_ADMIN_LEGACY_PROBE_HEADER,
  adminLegacyRedirectNeedsMiddleware,
} from '@/lib/admin/legacy-redirects-next';
import { resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';
import { isAdminModernization4cE2eMode } from '@/lib/admin/modernization-4c/e2e-mode';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';
import { routes } from '@/lib/routes';
import {
  isMiddlewareUserAdmin,
  refreshSessionCookies,
  resolveMiddlewareUser,
} from '@/lib/supabase-middleware';

function isPublicPath(pathname: string): boolean {
  if (isFmAdminMiddlewarePublicPath(pathname)) return true;
  if (pathname === '/ingen-tilgang') return true;
  if (pathname === routes.login || pathname.startsWith(`${routes.login}/`)) return true;
  if (pathname.startsWith('/auth/')) return true;
  if (pathname.startsWith('/api/auth/')) return true;
  if (pathname === '/sw.js') return true;
  if (pathname === '/offline') return true;
  if (pathname === '/manifest.webmanifest') return true;
  return false;
}

function loginRedirect(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = routes.login;
  loginUrl.search = '';
  loginUrl.searchParams.set(
    'next',
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.redirect(loginUrl);
}

/** 308 for query-avhengige legacy-admin-stier (se hub-routes). */
function legacyAdminRedirectResponse(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (!adminLegacyRedirectNeedsMiddleware(pathname)) return null;
  const destination = resolveAdminLegacyRedirect(pathname, request.nextUrl.search);
  if (!destination) return null;
  const url = request.nextUrl.clone();
  const [destPath, destQuery] = destination.split('?');
  url.pathname = destPath ?? routes.admin;
  url.search = destQuery ? `?${destQuery}` : '';
  return NextResponse.redirect(url, 308);
}

function mergeResponseCookies(from: NextResponse, onto: NextResponse): NextResponse {
  for (const cookie of from.cookies.getAll()) {
    onto.cookies.set(cookie);
  }
  return onto;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return refreshSessionCookies(request);
  }

  if (
    isAdminModernization4cE2eMode() &&
    request.headers.get(FM_ADMIN_LEGACY_PROBE_HEADER) === '1'
  ) {
    const legacyE2e = legacyAdminRedirectResponse(request);
    if (legacyE2e) return legacyE2e;
  }

  const { user, response, supabase } = await resolveMiddlewareUser(request);

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
    }
    return loginRedirect(request);
  }

  const admin = await isMiddlewareUserAdmin(supabase, user.id);
  if (!admin) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Ingen tilgang' }, { status: 403 });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/ingen-tilgang';
    url.search = '';
    return NextResponse.redirect(url);
  }

  const legacyRedirect = legacyAdminRedirectResponse(request);
  if (legacyRedirect) return mergeResponseCookies(response, legacyRedirect);

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};