'use client';

import { KontaktOssProvider } from '@/components/contact/kontakt-oss-provider';

export function DashboardShellFrame({ children }: { children: React.ReactNode }) {
  return <KontaktOssProvider>{children}</KontaktOssProvider>;
}