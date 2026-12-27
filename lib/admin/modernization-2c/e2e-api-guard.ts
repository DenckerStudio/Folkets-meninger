import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';

export function requireE2eModernization2cApi():
  | { ok: true }
  | { ok: false; status: number; error: string } {
  if (!isEditorialInsight2cE2eMode()) {
    return { ok: false, status: 404, error: 'E2E-rute er deaktivert.' };
  }
  return { ok: true };
}