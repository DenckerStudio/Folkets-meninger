'use client';

import { PageHeader } from '@/components/page-header';
import { AdminDagensGjoremalDashboard } from '@/components/admin/oversikt/admin-dagens-gjoremal-dashboard';
import { AdminOversiktRecommendations } from './admin-oversikt-recommendations';

export function AdminOversiktClient({fixture=false}:{fixture?:boolean}={}){
  return <div className="min-w-0 space-y-5">
    <PageHeader as="h1" title="Oversikt" description="Oppgaver som trenger oppmerksomhet, drift og aktivitet."/>
    <AdminDagensGjoremalDashboard fetchPath={fixture?'/api/e2e/admin-oversikt':undefined}/>
    <AdminOversiktRecommendations fetchPath={fixture?'/api/e2e/admin-oversikt/recommendations':undefined}/>
  </div>;
}
