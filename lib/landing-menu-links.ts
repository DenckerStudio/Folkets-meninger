import { routes } from '@/lib/routes';

export type LandingMenuLink = {
  key: string;
  label: string;
  href: string;
};

export function landingMenuLinks(isLoggedIn: boolean): LandingMenuLink[] {
  const links: LandingMenuLink[] = [
    { key: 'forside', label: 'Forside', href: routes.home },
    { key: 'avstemninger', label: 'Avstemninger', href: routes.avstemninger },
    { key: 'blogg', label: 'Blogg', href: routes.blogg },
    { key: 'om-oss', label: 'Om oss', href: routes.omOss },
    { key: 'saker', label: 'Saker', href: routes.saker },
  ];

  if (isLoggedIn) {
    links.push({ key: 'dashboard', label: 'Dashboard', href: routes.dashboard });
  } else {
    links.push({ key: 'login', label: 'Logg inn', href: routes.login });
  }

  return links;
}