import { isAdminSakPoll4aE2eMode } from '@/lib/admin/sak-poll/e2e-mode';

export function requireE2eModernization4aApi():
  | { ok: true }
  | { ok: false; status: number; error: string } {
  if (!isAdminSakPoll4aE2eMode()) {
    return { ok: false, status: 404, error: 'E2E-rute er deaktivert.' };
  }
  return { ok: true };
}