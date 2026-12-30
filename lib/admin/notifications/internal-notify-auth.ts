import { createHash, timingSafeEqual } from 'node:crypto';

export const FM_ADMIN_NOTIFY_HEADER = 'x-fm-admin-notify-key';

export type InternalNotifyAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

function digestSecret(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Konstant-tids sammenligning uten lengdelekkasje. */
export function safeEqualAdminNotifySecret(expected: string, provided: string): boolean {
  return timingSafeEqual(digestSecret(expected), digestSecret(provided));
}

export function verifyInternalAdminNotifyAuth(request: Request): InternalNotifyAuthResult {
  const expected = process.env.ADMIN_NOTIFY_API_KEY?.trim();
  if (!expected) {
    return { ok: false, status: 503, error: 'ADMIN_NOTIFY_API_KEY is not configured' };
  }

  const provided = request.headers.get(FM_ADMIN_NOTIFY_HEADER)?.trim();
  if (!provided || !safeEqualAdminNotifySecret(expected, provided)) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  return { ok: true };
}