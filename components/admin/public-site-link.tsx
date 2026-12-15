'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import {
  PUBLIC_SITE_LINK_NEW_TAB,
  resolvePublicSiteHref,
  useAdminPublicSiteLinks,
} from '@/lib/admin/public-app-links';
import { cn } from '@/lib/utils';

type PublicSiteLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & {
  href: string;
};

/** Lenke til offentlig fm-web: relativ i fm-web, absolutt + ny fane i admin-appen. */
export function PublicSiteLink({ href, className, ...rest }: PublicSiteLinkProps) {
  const usePublicApp = useAdminPublicSiteLinks();
  const resolved = resolvePublicSiteHref(href, { usePublicApp });
  const external = usePublicApp && resolved !== href;

  if (external) {
    return (
      <a
        href={resolved}
        className={cn(className)}
        {...PUBLIC_SITE_LINK_NEW_TAB}
        {...(rest as ComponentProps<'a'>)}
      />
    );
  }

  return <Link href={resolved} className={className} {...rest} />;
}