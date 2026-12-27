const ADMIN_USER_ID_QUERY =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isAdminUserIdQuery(value: string | null | undefined): value is string {
  const trimmed = value?.trim();
  return Boolean(trimmed && ADMIN_USER_ID_QUERY.test(trimmed));
}

/** Skill UUID i `?q=` (globalt søk) fra fritekstsøk i e-post/navn. */
export function parseAdminUsersUrlQuery(q: string | null | undefined): {
  textQuery: string;
  userId: string | null;
} {
  const trimmed = q?.trim() ?? '';
  if (isAdminUserIdQuery(trimmed)) {
    return { textQuery: '', userId: trimmed };
  }
  return { textQuery: trimmed, userId: null };
}