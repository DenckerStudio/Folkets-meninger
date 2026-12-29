'use client';

import type { ReactNode } from 'react';
import { AdminInView } from '@/components/admin/animated/in-view';

type AdminTabPanelProps = {
  panelKey: string;
  children: ReactNode;
  className?: string;
};

/** Kort innfading ved faneskifte. */
export function AdminTabPanel({ panelKey, children, className }: AdminTabPanelProps) {
  return (
    <AdminInView key={panelKey} className={className} once>
      {children}
    </AdminInView>
  );
}