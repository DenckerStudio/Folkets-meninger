import { Suspense } from 'react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { PolitikereExplorerFallback } from './politikere-explorer-fallback';
import { PolitikereExplorerLoader } from './politikere-explorer-loader';

export const revalidate = 1800;

export const metadata = buildPageMetadata({
  title: 'Politikere',
  description:
    'Oversikt over stortingsrepresentanter og regjeringsmedlemmer. Se hvem som representerer deg.',
  canonicalPath: '/dashboard/politikere',
});

export default function PolitikerePage() {
  return (
    <DashboardPage className="mx-auto w-full max-w-7xl">
      <PageHeader
        title="Politikere"
        description="Stortingsrepresentanter og regjeringsmedlemmer. Verifiserte politikere kan svare på saker og se anonymisert statistikk fra velgerne sine."
      />

      <Suspense fallback={<PolitikereExplorerFallback />}>
        <PolitikereExplorerLoader />
      </Suspense>
    </DashboardPage>
  );
}