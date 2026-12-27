export type AdminSafeDisplayUrl = {
  href: string;
  external: boolean;
};

/** Kun http(s) eller intern relativ sti — for admin-visning av bruker-/skjemainndata. */
export function adminSafeDisplayUrl(raw: string): AdminSafeDisplayUrl | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { href: trimmed, external: false };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { href: parsed.href, external: true };
    }
  } catch {
    return null;
  }

  return null;
}