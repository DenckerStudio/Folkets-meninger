import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

function escapeRegExp(segment: string): string {
  return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectPageFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectPageFiles(full, acc);
    } else if (entry.isFile() && entry.name === 'page.tsx') {
      acc.push(full);
    }
  }
  return acc;
}

export function listAdminDashboardPageFiles(repoRoot: string): string[] {
  const root = join(repoRoot, 'apps/admin/app/dashboard/admin');
  return collectPageFiles(root).map((abs) =>
    relative(join(repoRoot, 'apps/admin/app'), abs).replace(/\\/g, '/'),
  );
}

/** Regex for hver dashboard-admin page.tsx-rute under apps/admin/app. */
export function buildAdminDashboardPageRoutePatterns(repoRoot: string): RegExp[] {
  const files = listAdminDashboardPageFiles(repoRoot);
  return files.map((pageFile) => {
    const routeSegments = pageFile
      .replace(/\/page\.tsx$/, '')
      .split('/')
      .filter(Boolean)
      .map((segment) =>
        segment.startsWith('[') && segment.endsWith(']') ? '[^/]+' : escapeRegExp(segment),
      );
    return new RegExp(`^/${routeSegments.join('/')}$`);
  });
}

export function adminDashboardRouteHasPage(pathname: string, repoRoot: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const patterns = buildAdminDashboardPageRoutePatterns(repoRoot);
  return patterns.some((pattern) => pattern.test(normalized));
}

/** Map page.tsx file to a concrete sample URL (dynamic segments → sample ids). */
export function adminDashboardPageFileToSampleUrl(pageFile: string): string {
  return pageFile
    .replace(/\/page\.tsx$/, '')
    .replace(/\[([^\]]+)\]/g, 'e2e-$1');
}

export function resolveAdminLegacyRedirectHitsPage(
  pathname: string,
  search: string,
  resolveRedirect: (path: string, query: string) => string | null,
): boolean {
  return resolveRedirect(pathname, search) !== null;
}