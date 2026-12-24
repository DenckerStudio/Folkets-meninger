import { Suspense } from 'react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import {
  PartikartetClient,
  type PartikartetPartyOption,
} from '@/components/partikartet/partikartet-client';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Partikartet',
  description:
    'Se hvor ofte Stortingspartiene stemmer likt — enighetsmatrise, allianser og filtre på komité og tema fra åpne voteringer.',
  canonicalPath: '/dashboard/partikartet',
});

function buildPartyOptions(): PartikartetPartyOption[] {
  return Object.entries(PARTY_LABELS)
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'no'));
}

export default function PartikartetPage() {
  return (
    <DashboardPage className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Partikartet"
        description="Utforsk enighet mellom partiene på tvers av saker — med konkrete voteringer du kan følge videre."
      />
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Laster partikartet …</p>
        }
      >
        <PartikartetClient parties={buildPartyOptions()} />
      </Suspense>
    </DashboardPage>
  );
}