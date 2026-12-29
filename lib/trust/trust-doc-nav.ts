import { routes } from '@/lib/routes';

export type TrustDocNavItem = {
  href: string;
  label: string;
};

export const TRUST_DOC_NAV_ITEMS: TrustDocNavItem[] = [
  { href: routes.personvern, label: 'Personvern og infrastruktur' },
  { href: routes.omMetode, label: 'Metode for avstemninger' },
  { href: routes.omAi, label: 'AI og modeller' },
  { href: routes.omOss, label: 'Om oss' },
  { href: routes.faq, label: 'Vanlige spørsmål' },
  { href: routes.innspill, label: 'Gi innspill' },
];

export const TRUST_DOC_STEMME_PLUS_ITEM: TrustDocNavItem = {
  href: routes.stemmePlus,
  label: 'Stemme+',
};

export function isTrustDocNavActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  return pathname.startsWith(`${href}/`);
}