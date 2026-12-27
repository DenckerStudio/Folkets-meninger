import { routes } from '@/lib/routes';

/** Stier fm-admin/CMS kan be om å revalidere via signert POST (ikke vilkårlige prefiks-strenger). */
export const ALLOWED_PUBLIC_REVALIDATE_PATHS = new Set<string>([routes.home, routes.blogg]);

export function filterAllowedRevalidatePaths(paths: string[]): string[] {
  return paths.filter((path) => ALLOWED_PUBLIC_REVALIDATE_PATHS.has(path));
}