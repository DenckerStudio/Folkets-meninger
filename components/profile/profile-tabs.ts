import type { LucideIcon } from 'lucide-react';
import { FileText, Heart, LayoutDashboard, PieChart, Settings } from 'lucide-react';
import { legacyProfileTabToSettingsSection } from '@/lib/min-side/sections';
import { isValgomatProfileTabEnabled } from '@/lib/min-side/valgomat-profile-tab';

export type ProfileMainTabId =
  | 'paavirkning'
  | 'mine-holdninger'
  | 'hjertesaker'
  | 'partiene';

export type ProfileTabId = ProfileMainTabId | 'innstillinger';

/** Legacy query values still accepted via `resolveProfileTab`. */
export type LegacyProfileTabId =
  | 'historikk'
  | 'valgomat'
  | 'innstillinger'
  | 'preferanser'
  | 'stemme-plus'
  | 'min-data'
  | 'varsler'
  | 'nokler'
  | 'personvern'
  | 'stemmer-og-meninger';

export const PROFILE_MAIN_TABS: {
  id: ProfileMainTabId;
  label: string;
  icon: LucideIcon;
  description: string;
}[] = [
  {
    id: 'paavirkning',
    label: 'Min påvirkning',
    icon: LayoutDashboard,
    description: 'Det du har bidratt med så langt',
  },
  {
    id: 'mine-holdninger',
    label: 'Mine holdninger',
    icon: FileText,
    description: 'Holdninger og avstemninger',
  },
  {
    id: 'hjertesaker',
    label: 'Hjertesaker',
    icon: Heart,
    description: 'Temaer du følger ekstra',
  },
  {
    id: 'partiene',
    label: 'Partiene nærmest deg',
    icon: PieChart,
    description: 'Partimatch fra holdningene dine',
  },
];

export function buildProfileMainTabs() {
  return PROFILE_MAIN_TABS.filter(
    (tab) => tab.id !== 'partiene' || isValgomatProfileTabEnabled(),
  );
}

export const PROFILE_TABS = [
  ...buildProfileMainTabs(),
  {
    id: 'innstillinger' as const,
    label: 'Innstillinger',
    icon: Settings,
    description: 'Preferanser, varsler, Stemme+ og personvern',
  },
];

export const PROFILE_TAB_IDS: ProfileTabId[] = PROFILE_TABS.map((t) => t.id);

export function isProfileTabId(value: string | null): value is ProfileTabId {
  return value !== null && PROFILE_TAB_IDS.includes(value as ProfileTabId);
}

export function getProfileTabLabel(tabId: ProfileTabId): string {
  const tab = PROFILE_TABS.find((item) => item.id === tabId);
  return tab?.label ?? 'Profil';
}

export function getProfileTabDescription(tabId: ProfileTabId): string {
  const tab = PROFILE_TABS.find((item) => item.id === tabId);
  return tab?.description ?? '';
}

const LEGACY_TO_PROFILE_TAB: Record<string, ProfileTabId> = {
  historikk: 'mine-holdninger',
  valgomat: 'partiene',
  innstillinger: 'hjertesaker',
  'stemmer-og-meninger': 'mine-holdninger',
  preferanser: 'innstillinger',
  varsler: 'innstillinger',
  'stemme-plus': 'innstillinger',
  nokler: 'innstillinger',
  'min-data': 'innstillinger',
  personvern: 'innstillinger',
};

/** Maps legacy `?tab=` to current profile tab ids (settings tabs → innstillinger). */
export function resolveProfileTab(tabParam: string | null): ProfileTabId | null {
  if (!tabParam) return null;
  if (isProfileTabId(tabParam)) return tabParam;
  return LEGACY_TO_PROFILE_TAB[tabParam] ?? null;
}

export function resolveLegacyProfileSettingsSection(
  tabParam: string | null,
): ReturnType<typeof legacyProfileTabToSettingsSection> {
  if (!tabParam) return null;
  return legacyProfileTabToSettingsSection(tabParam);
}