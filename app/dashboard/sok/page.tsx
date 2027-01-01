import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import { TverrsokClient } from '@/components/search/tverrsok-client';

export const metadata: Metadata = {
  title: 'Søk',
  description: 'Søk på tvers av saker, høringer, blogg, spørsmål og politikere i media.',
};

export default function TverrsokPage() {
  return (
    <DashboardPage className="space-y-5">
      <PageHeader title="Søk" description="Finn saker, spørsmål, blogginnlegg og medieopptredener fra ett sted." tourMobileId="sok" />
      <Suspense fallback={<div role="status" className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">Laster søk …</div>}>
        <TverrsokClient />
      </Suspense>
    </DashboardPage>
  );
}