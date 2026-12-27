import { isStemmePlusProductPausedPublic } from '@/lib/product/flags';
import { routes } from '@/lib/routes';

export const MIN_SIDE_SETTINGS_DEL_PARAM = 'del' as const;

export type MinSideSettingsSectionId =
  | 'preferanser'
  | 'varsler'
  | 'stemme-plus'
  | 'personvern';

export const MIN_SIDE_SETTINGS_SECTIONS: {
  id: MinSideSettingsSectionId;
  label: string;
}[] = [
  { id: 'preferanser', label: 'Preferanser' },
  { id: 'varsler', label: 'Varsler' },
  { id: 'stemme-plus', label: 'Stemme+' },
  { id: 'personvern', label: 'Personvern og konto' },
];

const settingsBase = `${routes.minSide}/innstillinger`;

export function minSideSettingsHref(
  section: MinSideSettingsSectionId = 'preferanser',
): string {
  if (section === 'preferanser') {
    return settingsBase;
  }
  return `${settingsBase}?${MIN_SIDE_SETTINGS_DEL_PARAM}=${encodeURIComponent(section)}`;
}

export function visibleMinSideSettingsSections() {
  if (isStemmePlusProductPausedPublic()) {
    return MIN_SIDE_SETTINGS_SECTIONS.filter((section) => section.id !== 'stemme-plus');
  }
  return MIN_SIDE_SETTINGS_SECTIONS;
}

/** Stemme+ settings tab or neutral fallback while product is paused. */
export function minSideLegacyStemmePlusSettingsHref(): string {
  if (isStemmePlusProductPausedPublic()) {
    return minSideSettingsHref('personvern');
  }
  return minSideSettingsHref('stemme-plus');
}

/** Stripe Checkout / Customer Portal return URL for self-service billing. */
export function minSideStripeSelfServiceReturnHref(): string {
  return minSideLegacyStemmePlusSettingsHref();
}

export function resolveMinSideSettingsSection(
  del: string | null | undefined,
): MinSideSettingsSectionId {
  const match = MIN_SIDE_SETTINGS_SECTIONS.find((entry) => entry.id === del);
  const resolved = match?.id ?? 'preferanser';
  if (isStemmePlusProductPausedPublic() && resolved === 'stemme-plus') {
    return 'personvern';
  }
  return resolved;
}

/** Legacy settings routes (varsler, stemme-plus, nokler, personvern). */
export function legacyMinSidePathRedirect(pathname: string): string | null {
  const normalized = pathname.replace(/\/$/, '');
  const base = routes.minSide;
  const stemmePlusTarget = minSideLegacyStemmePlusSettingsHref();
  const map: Record<string, string> = {
    [`${base}/varsler`]: minSideSettingsHref('varsler'),
    [`${base}/stemme-plus`]: stemmePlusTarget,
    [`${base}/nokler`]: stemmePlusTarget,
    [`${base}/personvern`]: minSideSettingsHref('personvern'),
    [`${base}/stemmer-og-meninger`]: `${base}/mine-holdninger`,
  };
  return map[normalized] ?? null;
}