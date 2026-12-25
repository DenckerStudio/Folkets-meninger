'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { SiteHeader } from '@/admin-components/site-header';
import { resolveAdminHeaderTitle } from '@/lib/admin/nav';

type AdminSiteHeaderProps = {
  trailing?: ReactNode;
};

export function AdminSiteHeader({ trailing }: AdminSiteHeaderProps) {
  const pathname = usePathname() ?? '';
  const title = resolveAdminHeaderTitle(pathname);
  return <SiteHeader title={title} trailing={trailing} />;
}