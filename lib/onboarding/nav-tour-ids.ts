import { routes } from '@/lib/routes';

/** Map dashboard nav hrefs to `data-tour` ids for the product tour. */
export function dataTourIdForNavHref(href: string): string | undefined {
  switch (href) {
    case routes.home:
    case routes.folketsMeninger:
      return 'forside';
    case routes.saker:
      return 'saker';
    case routes.avstemninger:
      return 'avstemninger';
    case routes.tverrsok:
      return 'sok';
    case routes.politikere:
      return 'politikere';
    case routes.blogg:
      return 'blogg';
    case routes.minSide:
      return 'profil';
    default:
      return undefined;
  }
}