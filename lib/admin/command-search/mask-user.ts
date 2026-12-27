/** Minimal brukervisning for admin-søk — ingen full e-post i trefflisten. */
export function adminSearchUserTitle(input: {
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  userId: string;
}): string {
  const display = input.displayName?.trim();
  if (display) return display;
  const composed = [input.firstName, input.lastName].filter(Boolean).join(' ').trim();
  if (composed) return composed;
  return `Bruker ${input.userId.slice(0, 8)}`;
}

export function maskEmailForAdminSearch(email: string | null): string | null {
  if (!email?.includes('@')) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  const head = local.slice(0, 1);
  return `${head}…@${domain}`;
}