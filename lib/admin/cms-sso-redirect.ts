import { createCmsSsoToken } from '@/lib/cms/sso-token';
import { resolveCmsAdminUrl, resolveCmsBaseUrl } from '@/lib/cms/admin-entry';

export type CmsSsoRedirectResult =
  | {
      kind: 'sso';
      status: 307;
      location: string;
      cacheControl: 'no-store';
    }
  | {
      kind: 'fallback';
      status: 302;
      location: string;
      cacheControl: 'no-store';
    };

export function buildCmsSsoRedirect(args: {
  email: string;
  secret: string | undefined;
  cmsUrl?: string;
  nowMs?: number;
}): CmsSsoRedirectResult {
  const cmsBase = (args.cmsUrl?.trim() || resolveCmsBaseUrl()).replace(/\/+$/, '');
  const secret = args.secret?.trim();

  if (!secret) {
    return {
      kind: 'fallback',
      status: 302,
      location: `${cmsBase}/admin`,
      cacheControl: 'no-store',
    };
  }

  const token = createCmsSsoToken({
    email: args.email,
    secret,
    nowMs: args.nowMs,
  });

  const location = `${cmsBase}/api/sso/exchange?token=${encodeURIComponent(token)}`;
  return {
    kind: 'sso',
    status: 307,
    location,
    cacheControl: 'no-store',
  };
}

export function resolveCmsSsoFallbackAdminUrl(): string {
  return resolveCmsAdminUrl();
}