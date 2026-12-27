'use client';

import { AdminDagensGjoremalDashboard } from '@/components/admin/oversikt/admin-dagens-gjoremal-dashboard';
import { AdminOversiktRecommendations } from './admin-oversikt-recommendations';

export function AdminOversiktClient() {
  return (
    <div className="space-y-8">
      <AdminDagensGjoremalDashboard />
      <AdminOversiktRecommendations />
    </div>
  );
}