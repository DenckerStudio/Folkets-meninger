import { NextResponse, type NextRequest } from 'next/server';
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return refreshSessionCookies(request);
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

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};