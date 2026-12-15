import { createServerClient } from '@supabase/ssr';
import { getPublicSupabaseAnonKey } from '@/lib/supabase-public-env';
import type { User } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

const MIDDLEWARE_AUTH_TIMEOUT_MS = 3_500;

type MiddlewareSupabaseClient = ReturnType<typeof createServerClient>;

type UserVerificationClient = {
  auth: {
    getUser: () => Promise<{ data: { user: User | null } }>;
  };
};

export function hasSupabaseAuthCookies(request: NextRequest): boolean {
  return request.cookies.getAll().some(
    (cookie) => cookie.name.startsWith('sb-') && cookie.name.includes('auth-token'),
  );
}

export function createMiddlewareSupabaseClient(
  request: NextRequest,
  response: NextResponse,
): { supabase: MiddlewareSupabaseClient; getResponse: () => NextResponse } {
  let supabaseResponse = response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    getPublicSupabaseAnonKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  return {
    supabase,
    getResponse: () => supabaseResponse,
  };
}

export async function getUserWithTimeout(
  supabase: UserVerificationClient,
): Promise<User | null> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const result = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error('MIDDLEWARE_AUTH_TIMEOUT')),
          MIDDLEWARE_AUTH_TIMEOUT_MS,
        );
      }),
    ]);

    return result.data.user;
  } catch {
    return null;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

export async function refreshSessionCookies(
  request: NextRequest,
): Promise<NextResponse> {
  if (!hasSupabaseAuthCookies(request)) {
    return NextResponse.next({ request });
  }

  const initialResponse = NextResponse.next({ request });
  const { supabase, getResponse } = createMiddlewareSupabaseClient(request, initialResponse);
  await supabase.auth.getSession();
  return getResponse();
}

export async function resolveMiddlewareUser(
  request: NextRequest,
): Promise<{
  user: User | null;
  response: NextResponse;
  supabase: MiddlewareSupabaseClient;
}> {
  const initialResponse = NextResponse.next({ request });
  const { supabase, getResponse } = createMiddlewareSupabaseClient(request, initialResponse);
  const user = await getUserWithTimeout(supabase);
  return { user, response: getResponse(), supabase };
}

/** RBAC admin check for edge middleware (uses the caller's JWT + user_roles RLS). */
export async function isMiddlewareUserAdmin(
  supabase: MiddlewareSupabaseClient,
  userId: string,
): Promise<boolean> {
  if (!userId) return false;

  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .maybeSingle();
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}
