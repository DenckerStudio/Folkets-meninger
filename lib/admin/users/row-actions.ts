import type { AdminUserRow } from '@/lib/admin/users/types';

/** Permanent sletting krever e-postbekreftelse i dialogen. */
export function adminUserCanHardDelete(user: AdminUserRow): boolean {
  return Boolean(user.email?.trim());
}

export function adminUserHardDeleteBlockedReason(user: AdminUserRow): string | null {
  if (adminUserCanHardDelete(user)) return null;
  return 'Brukeren har ingen e-postadresse, så permanent sletting kan ikke bekreftes her.';
}