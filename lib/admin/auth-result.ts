export type AdminApiAuthResult =
  | { ok: true; userId: string }
  | { ok: false; status: 401 | 403; error: string };

/** Ren API-rollesjekk — brukes av requireAdmin() og enhetstester. */
export function resolveAdminApiAuth(
  user: { id: string } | null | undefined,
  hasAdminRole: boolean,
): AdminApiAuthResult {
  if (!user?.id) {
    return { ok: false, status: 401, error: 'Du må være logget inn' };
  }
  if (!hasAdminRole) {
    return { ok: false, status: 403, error: 'Ingen tilgang' };
  }
  return { ok: true, userId: user.id };
}