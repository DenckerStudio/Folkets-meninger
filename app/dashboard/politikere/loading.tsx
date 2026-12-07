import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import { PolitikereExplorerFallback } from './politikere-explorer-fallback';

/** Ingress i første paint mens ruten laster — erstatter generisk dashboard-skjelett. */
export default function PolitikereLoading() {
  return (
    <DashboardPage>
      <PageHeader
        title="Politikere"
        description="Stortingsrepresentanter og regjeringsmedlemmer. Verifiserte politikere kan svare på saker og se anonymisert statistikk fra velgerne sine."
      />
      <PolitikereExplorerFallback />
    </DashboardPage>
  );
}