'use client';

import { AdminDagensGjoremalDashboard } from '@/components/admin/oversikt/admin-dagens-gjoremal-dashboard';
import { AdminUptimeServiceStrip } from '@/components/admin/drift/admin-uptime-service-strip';
import { AdminOversiktRecommendations } from './admin-oversikt-recommendations';

export function AdminOversiktClient() {
  return (
    <div className="space-y-8">
      <AdminUptimeServiceStrip />
      <AdminDagensGjoremalDashboard />
      <AdminOversiktRecommendations />
    </div>
  );
}