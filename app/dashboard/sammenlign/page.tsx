import { Suspense } from 'react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import {
  SammenlignClient,
  type SammenlignPartyOption,
  type SammenlignPolitikerOption,
} from '@/components/sammenlign/sammenlign-client';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Sammenlign partier og politikere',
  description:
    'Se side ved side hvordan partier og stortingsrepresentanter stemmer i Stortinget — enighetsgrad og konkrete voteringer fra åpne data.',
  canonicalPath: '/dashboard/sammenlign',
});

function buildPartyOptions(): SammenlignPartyOption[] {
  return Object.entries(PARTY_LABELS)
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'no'));
}

async function SammenlignLoader() {
  const politikereRaw = await getPolitikereOversikt();
  const politikere: SammenlignPolitikerOption[] = politikereRaw
    .map((rep) => ({
      id: String(rep.id),
      name: `${rep.fornavn} ${rep.etternavn}`.trim(),
      partyName: rep.parti.navn,
      fylke: rep.fylke.navn,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'no'));

  return <SammenlignClient parties={buildPartyOptions()} politikere={politikere} />;
}

export default function SammenlignPage() {
  return (
    <DashboardPage className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Sammenlign"
        description="Velg 2–3 partier eller politikere og se enighetsgrad, nøkkeltall og voteringer der de stemte likt eller ulikt."
      />
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Laster partier og politikere …</p>
        }
      >
        <SammenlignLoader />
      </Suspense>
    </DashboardPage>
  );
}