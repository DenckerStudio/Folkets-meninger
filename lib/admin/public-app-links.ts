import { createContext, useContext } from 'react';

export {
  PUBLIC_SITE_LINK_NEW_TAB,
  publicAppPathHref,
  publicAppSakHref,
  resolvePublicSiteHref,
  shouldLinkToPublicApp,
} from '@/lib/admin/public-app-link-urls';

/** Om lenker til offentlig fm-web skal peke på PUBLIC_APP_URL (admin-appen). */
export const AdminPublicSiteLinksContext = createContext(false);

export function useAdminPublicSiteLinks(): boolean {
  return useContext(AdminPublicSiteLinksContext);
}