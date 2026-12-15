import { PREFERENCE_KEYS } from '@/lib/preferences/keys';
import { readLocalStorage, writeLocalStorage } from '@/lib/preferences/local-storage';

export const DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY = PREFERENCE_KEYS.dashboard.desktopSidebarExpanded;

/** Default: expanded (full labels) on first visit. */
export const DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT = true;

export type DashboardSidebarChromeState = 'expanded' | 'collapsed';

export function isDashboardSidebarExpandedValue(value: unknown): value is boolean {
  return value === true || value === false;
}

export function parseDashboardSidebarExpanded(
  raw: string | null,
  defaultValue = DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT,
): boolean {
  if (raw === null) return defaultValue;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (isDashboardSidebarExpandedValue(parsed)) return parsed;
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

export function readDashboardSidebarExpandedFromStorage(
  getItem: (key: string) => string | null,
): boolean {
  return parseDashboardSidebarExpanded(getItem(DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY));
}

export function writeDashboardSidebarExpandedToStorage(
  setItem: (key: string, value: string) => void,
  expanded: boolean,
): void {
  setItem(DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY, JSON.stringify(expanded));
}

export function readDashboardSidebarExpanded(): boolean {
  const stored = readLocalStorage<unknown>(DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY);
  if (isDashboardSidebarExpandedValue(stored)) return stored;
  return DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT;
}

export function writeDashboardSidebarExpanded(expanded: boolean): void {
  writeLocalStorage(DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY, expanded);
}

export function dashboardSidebarChromeState(expanded: boolean): DashboardSidebarChromeState {
  return expanded ? 'expanded' : 'collapsed';
}