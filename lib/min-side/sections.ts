import type { LucideIcon } from 'lucide-react';
import { FileText, Heart, LayoutDashboard, PieChart } from 'lucide-react';
import { routes } from '@/lib/routes';
import {
  MIN_SIDE_SETTINGS_DEL_PARAM,
  minSideLegacyStemmePlusSettingsHref,
  minSideSettingsHref,
  type MinSideSettingsSectionId,
} from '@/lib/min-side/settings';
import { isValgomatProfileTabEnabled } from '@/lib/min-side/valgomat-profile-tab';

export type MinSideMainTabId =
  | 'paavirkning'
  | 'mine-holdninger'
  | 'hjertesaker'
  | 'partiene';

export type MinSideSectionId = MinSideMainTabId | 'innstillinger';

/** Accepted by `minSideSectionHref` for backwards-compatible links. */
export type MinSideLegacySectionId =
  | 'oversikt'
  | 'stemmer-og-meninger'
  | 'varsler'
  | 'stemme-plus'
  | 'nokler'
  | 'personvern';

export type MinSideNavTarget = MinSideSectionId | MinSideLegacySectionId;

export type MinSideNavItem = {
  id: MinSideMainTabId;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

const minSideBase = routes.minSide;

type MinSideMainTabDef = {
  id: MinSideMainTabId;
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
};

const MIN_SIDE_MAIN_TAB_DEFS: MinSideMainTabDef[] = [
  {
    id: 'paavirkning',
    label: 'Min påvirkning',
    description: 'Det du har bidratt med så langt',
    path: '',
    icon: LayoutDashboard,
  },
  {
    id: 'mine-holdninger',
    label: 'Mine holdninger',
    description: 'Holdninger og avstemninger',
    path: '/mine-holdninger',
    icon: FileText,
  },
  {
    id: 'hjertesaker',
    label: 'Hjertesaker',
    description: 'Temaer du følger ekstra',
    path: '/hjertesaker',
    icon: Heart,
  },
  {
    id: 'partiene',
    label: 'Partiene nærmest deg',
    description: 'Partimatch fra holdningene dine',
    path: '/partiene',
    icon: PieChart,
  },
];

function mainTabHref(id: MinSideMainTabId): string {
  const def = MIN_SIDE_MAIN_TAB_DEFS.find((entry) => entry.id === id);
  if (!def) return minSideBase;
  return def.path ? `${minSideBase}${def.path}` : minSideBase;
}

export function buildMinSideMainNavItems(): MinSideNavItem[] {
  return MIN_SIDE_MAIN_TAB_DEFS.filter(
    (entry) => entry.id !== 'partiene' || isValgomatProfileTabEnabled(),
  ).map((entry) => ({
    id: entry.id,
    label: entry.label,
    description: entry.description,
    icon: entry.icon,
    href: entry.path ? `${minSideBase}${entry.path}` : minSideBase,
  }));
}

/** @deprecated Use `buildMinSideMainNavItems` — kept for tests that import the constant name. */
export const MIN_SIDE_NAV_ITEMS: MinSideNavItem[] = buildMinSideMainNavItems();

export function minSideInnstillingerHref(): string {
  return `${minSideBase}/innstillinger`;
}

export function minSideSectionHref(id: MinSideNavTarget): string {
  switch (id) {
    case 'paavirkning':
    case 'oversikt':
      return minSideBase;
    case 'mine-holdninger':
    case 'stemmer-og-meninger':
      return mainTabHref('mine-holdninger');
    case 'hjertesaker':
      return mainTabHref('hjertesaker');
    case 'partiene':
      return mainTabHref('partiene');
    case 'innstillinger':
      return minSideInnstillingerHref();
    case 'varsler':
      return minSideSettingsHref('varsler');
    case 'stemme-plus':
    case 'nokler':
      return minSideLegacyStemmePlusSettingsHref();
    case 'personvern':
      return minSideSettingsHref('personvern');
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

export function resolveMinSideSectionId(pathname: string): MinSideSectionId {
  const normalized = pathname.replace(/\/$/, '') || minSideBase;
  if (normalized === minSideBase) return 'paavirkning';
  if (normalized.startsWith(`${minSideBase}/innstillinger`)) return 'innstillinger';
  if (normalized.startsWith(mainTabHref('mine-holdninger'))) return 'mine-holdninger';
  if (normalized.startsWith(mainTabHref('hjertesaker'))) return 'hjertesaker';
  if (normalized.startsWith(mainTabHref('partiene'))) return 'partiene';
  if (normalized === `${minSideBase}/varsler`) return 'innstillinger';
  if (normalized === `${minSideBase}/stemme-plus`) return 'innstillinger';
  if (normalized === `${minSideBase}/nokler`) return 'innstillinger';
  if (normalized === `${minSideBase}/personvern`) return 'innstillinger';
  if (normalized === `${minSideBase}/stemmer-og-meninger`) return 'mine-holdninger';
  return 'paavirkning';
}

/** Legacy `?tab=` on `/dashboard/min-side` → canonical path. */
const LEGACY_TAB_TO_PATH: Record<string, string> = {
  historikk: mainTabHref('mine-holdninger'),
  valgomat: mainTabHref('partiene'),
  innstillinger: mainTabHref('hjertesaker'),
  preferanser: minSideSettingsHref('preferanser'),
  varsler: minSideSettingsHref('varsler'),
  'min-data': minSideSettingsHref('personvern'),
  personvern: minSideSettingsHref('personvern'),
  'stemmer-og-meninger': mainTabHref('mine-holdninger'),
};

export function legacyTabRedirectPath(tab: string | null): string | null {
  if (!tab) return null;
  if (tab === 'stemme-plus' || tab === 'nokler') {
    return minSideLegacyStemmePlusSettingsHref();
  }
  return LEGACY_TAB_TO_PATH[tab] ?? null;
}

const LEGACY_PASSTHROUGH_PARAMS = ['tour', 'checkout', MIN_SIDE_SETTINGS_DEL_PARAM] as const;

function appendPassthroughParams(
  targetPath: string,
  params: Record<string, string | string[] | undefined>,
): string {
  const [path, existingQs] = targetPath.split('?');
  const search = new URLSearchParams(existingQs ?? '');
  for (const key of LEGACY_PASSTHROUGH_PARAMS) {
    const raw = params[key];
    if (typeof raw === 'string' && raw.length > 0) {
      search.set(key, raw);
    }
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Server-side redirect for `/dashboard/min-side?tab=…` (avoids overview flash). */
export function legacyMinSideRedirectFromSearchParams(
  params: Record<string, string | string[] | undefined>,
): string | null {
  const tab = typeof params.tab === 'string' ? params.tab : null;
  const targetPath = legacyTabRedirectPath(tab);
  if (!targetPath) return null;
  return appendPassthroughParams(targetPath, params);
}

export function isMinSidePath(pathname: string): boolean {
  return pathname === routes.minSide || pathname.startsWith(`${routes.minSide}/`);
}

export function legacyProfileTabToSettingsSection(
  tab: string,
): MinSideSettingsSectionId | null {
  switch (tab) {
    case 'preferanser':
      return 'preferanser';
    case 'varsler':
      return 'varsler';
    case 'stemme-plus':
    case 'nokler':
      return 'stemme-plus';
    case 'min-data':
    case 'personvern':
      return 'personvern';
    default:
      return null;
  }
}