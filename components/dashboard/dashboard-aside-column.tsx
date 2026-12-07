'use client';

import { useEffect, useState } from 'react';
import DashboardSidebar from '@/components/dashboard/dashboard-sidebar';

const DESKTOP_SIDEBAR_MIN_PX = 1280;

/** Desktop-only sidebar column — omitted from mobile HTML to keep LCP on page content. */
export function DashboardAsideColumn() {
  const [showAside, setShowAside] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${DESKTOP_SIDEBAR_MIN_PX}px)`);
    const sync = () => setShowAside(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  if (!showAside) return null;

  return (
    <aside className="hidden xl:block">
      <div className="sticky top-24">
        <DashboardSidebar />
      </div>
    </aside>
  );
}