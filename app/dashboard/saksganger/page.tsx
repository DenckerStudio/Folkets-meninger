import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { PageHeader } from '@/components/page-header';
import { getSaksganger } from '@/lib/stortinget';
import { SaksgangerOverview } from '@/components/sak/saksganger-overview';

export const revalidate = 86400;

export default async function SaksgangerPage() {
  const saksganger = await getSaksganger();
  return (
    <DashboardPage className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Saksganger"
        description="Se hvilke steg en sak kan gå gjennom på Stortinget, fra første behandling til avslutning."
      />
      {saksganger.length === 0 ? (
        <EmptyState title="Saksganger ikke tilgjengelige" description="Vi har ingen saksganger å vise fra Stortingets datakilde akkurat nå." tone="error" />
      ) : (
        <SaksgangerOverview saksganger={saksganger} />
      )}
    </DashboardPage>
  );
}
