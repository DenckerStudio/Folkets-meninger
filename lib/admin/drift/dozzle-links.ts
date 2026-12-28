import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

export function readDozzleAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.DOZZLE_ADMIN_URL);
}

/** Dozzle deep-link til container (uten vilkårlig URL — kun validert base + container-navn). */
export function buildDozzleContainerHref(
  containerName: string,
  baseUrl: string | null = readDozzleAdminUrl(),
): string | null {
  const trimmed = containerName.trim();
  if (!baseUrl || !trimmed) return null;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,126}$/.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(baseUrl);
    const encoded = encodeURIComponent(trimmed);
    url.hash = `#!/container/${encoded}`;
    return url.href;
  } catch {
    return null;
  }
}