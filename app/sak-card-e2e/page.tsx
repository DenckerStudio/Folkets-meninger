import { notFound } from 'next/navigation';
import { SakDiscoveryCard } from '@/components/sak/sak-discovery-card';
import type { SakListItem } from '@/lib/stortinget';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

const issue: SakListItem = {
  id: 'synthetic-case',
  title: 'Syntetisk sak med kilder',
  summary: 'Syntetisk sammendrag',
  status: 'pending',
  votes: { for: 0, against: 0, abstain: 0, total: 0 },
  category: 'Syntetisk kategori',
  date: '2026-01-01',
  sakKind: 'lovforslag',
  henvisning: 'Syntetisk dokument',
  dokumentgruppe: null,
  votingOpen: true,
  votingDaysLeft: null,
};

export default function SakCardE2ePage() {
  if (process.env.FM_SAK_CARD_E2E_PAGE !== '1') notFound();
  // Standalone synthetic-only route. No DB, vote, auth override or real data.
  return (
    <main className="mx-auto max-w-xl p-4">
      <div data-testid="sak-card-fixture">
        <SakDiscoveryCard issue={issue} labels={['Syntetisk emne']} />
      </div>
      <button type="button" className="mt-6 min-h-11">Utenfor kortet</button>
    </main>
  );
}
