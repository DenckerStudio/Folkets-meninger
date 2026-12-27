/** Fast bunnnavigasjon i fm-admin (min-h-14 + etiketter + safe-area). */
export const ADMIN_MOBILE_BOTTOM_NAV_HEIGHT = '4rem';

export const adminMobileChromeCssVars = {
  '--admin-mobile-bottom-nav-height': ADMIN_MOBILE_BOTTOM_NAV_HEIGHT,
} as const;

export function adminMobileBottomInset(): string {
  return `calc(${ADMIN_MOBILE_BOTTOM_NAV_HEIGHT} + env(safe-area-inset-bottom, 0px))`;
}