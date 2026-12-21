const DEFAULT_CMS_ORIGIN = 'https://cms.folkets-meninger.no';

export type AdminCmsSidebarLink = {
  href: string;
  external: boolean;
};

export function resolveCmsBaseUrl(): string {
  const fromEnv = process.env.CMS_URL?.trim();
  const base = (fromEnv || DEFAULT_CMS_ORIGIN).replace(/\/+$/, '');
  return base;
}

export function resolveCmsAdminUrl(): string {
  return `${resolveCmsBaseUrl()}/admin`;
}

export function isFmCmsSsoConfigured(): boolean {
  return Boolean(process.env.FM_CMS_SSO_SECRET?.trim());
}

/** Same-origin SSO handoff when configured; otherwise direct CMS admin URL. */
export function resolveCmsAdminEntryHref(): string {
  if (isFmCmsSsoConfigured()) {
    return '/api/admin/cms-sso';
  }
  return resolveCmsAdminUrl();
}

export function buildAdminCmsSidebarLink(): AdminCmsSidebarLink {
  const external = !isFmCmsSsoConfigured();
  return {
    href: resolveCmsAdminEntryHref(),
    external,
  };
}