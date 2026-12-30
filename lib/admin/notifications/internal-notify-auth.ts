import { timingSafeEqual } from 'node:crypto';

export const FM_ADMIN_NOTIFY_HEADER = 'x-fm-admin-notify-key';

export type InternalNotifyAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

function safeEqual(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyInternalAdminNotifyAuth(request: Request): InternalNotifyAuthResult {
  const expected = process.env.ADMIN_NOTIFY_API_KEY?.trim();
  if (!expected) {
    return { ok: false, status: 503, error: 'ADMIN_NOTIFY_API_KEY is not configured' };
  }

  const provided = request.headers.get(FM_ADMIN_NOTIFY_HEADER)?.trim();
  if (!provided || !safeEqual(expected, provided)) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  return { ok: true };
}