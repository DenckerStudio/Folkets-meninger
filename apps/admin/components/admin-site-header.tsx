'use client';

import type { ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { SiteHeader } from '@/admin-components/site-header';
import { resolveAdminHeaderTitle } from '@/lib/admin/nav';

type AdminSiteHeaderProps = {
  trailing?: ReactNode;
};

export function AdminSiteHeader({ trailing }: AdminSiteHeaderProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const title = resolveAdminHeaderTitle(pathname, search ? `?${search}` : '');
  return <SiteHeader title={title} trailing={trailing} />;
}