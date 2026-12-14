import { permanentRedirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

export async function legacyAdminPageRedirect(
  sourcePath: string,
  searchParams: Record<string, string | string[] | undefined> | undefined,
): Promise<never> {
  const params = new URLSearchParams();
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (typeof value === 'string') params.set(key, value);
      else if (Array.isArray(value)) value.forEach((entry) => params.append(key, entry));
    }
  }
  const search = params.toString();
  const dest =
    resolveAdminLegacyRedirect(sourcePath, search ? `?${search}` : '') ?? routes.admin;
  const gatePath = dest.split('?')[0] ?? routes.admin;
  await requireAdminPage(gatePath);
  permanentRedirect(dest);
}