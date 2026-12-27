/**
 * fm-admin middleware: paths som slipper gjennom uten innlogget admin-økt.
 * Ruten må fortsatt validere cron/agent-nøkkel eller admin-session.
 */
export const FM_ADMIN_MIDDLEWARE_PUBLIC_API_PATHS = [
  '/api/health',
  '/api/admin/ord-vs-handling/ingest',
  '/api/admin/publishing-studio/some-motor/generate',
] as const;

export function isFmAdminMiddlewarePublicPath(pathname: string): boolean {
  if (pathname === '/ingen-tilgang') return true;
  if (pathname === '/api/health') return true;
  if (pathname === '/api/admin/ord-vs-handling/ingest') return true;
  if (pathname === '/api/admin/publishing-studio/some-motor/generate') return true;
  if (process.env.FM_PUBLISHING_STUDIO_E2E_PAGE === '1' && pathname === '/e2e/publiseringsstudio-tabs') {
    return true;
  }
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME === '1' && pathname === '/e2e/publiseringsstudio-some') {
    return true;
  }
  return false;
}