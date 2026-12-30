import Link from 'next/link';
import { Suspense } from 'react';
import { GitCompare } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import { routes } from '@/lib/routes';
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
        tourMobileId="politikere"
      />

      <p className="mb-6">
        <Link
          href={routes.sammenlign}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand/40 hover:text-brand"
        >
          <GitCompare className="h-4 w-4 shrink-0 text-brand" aria-hidden />
          Sammenlign partier og politikere
        </Link>
      </p>

      <Suspense fallback={<PolitikereExplorerFallback />}>
        <PolitikereExplorerLoader />
      </Suspense>
    </DashboardPage>
  );
}