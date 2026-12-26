import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import { getPolitikerProfileData } from '@/lib/politiker-profile-data';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';
import PolitikerProfileShell from '@/components/politikere/politiker-profile-shell';
import { PolitikerMediaPanel } from '@/components/politikere/politiker-media-panel';
import { loadPoliticianMediaAppearances } from '@/lib/politician-media/db-read';
import { isPolitikerTabId } from '@/components/politikere/politiker-tabs';
import { PolitikerStemmerServerPanel } from '@/components/politikere/politiker-stemmer-server-panel';
import { PolitikerStemmerLoading } from '@/components/politikere/politiker-stemmer-loading';
import { PolitikerPartyPromisesSection } from '@/components/party-promises/politiker-party-promises-section';
import { loadPartyPromisesForPoliticianParty } from '@/lib/party-promises/public-read.server';
import { RybbitPoliticianView } from '@/components/analytics/rybbit-view-events';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const politikere = await getPolitikereOversikt().catch(() => []);
  const rep = politikere.find((r) => String(r.id) === String(id));

  if (!rep) {
    return buildPageMetadata({
      title: 'Politiker ikke funnet',
      description: 'Fant ikke politikeren i Stortingets åpne data.',
      canonicalPath: `/dashboard/politikere/${id}`,
      robots: { index: false, follow: false },
    });
  }

  const name = [rep.fornavn, rep.etternavn].filter(Boolean).join(' ').trim();
  const role = rep.erRegjeringsmedlem ? rep.tittel : 'Stortingsrepresentant';
  const description = truncateDescription(
    [
      partyLine(name, rep.parti?.navn),
      role,
      rep.fylke?.navn,
      'Se profil, roller, voteringer og hva brukerne mener på Folkets Meninger.',
    ]
      .filter(Boolean)
      .join(' '),
  );

  return buildPageMetadata({
    title: name,
    description,
    canonicalPath: `/dashboard/politikere/${id}`,
    openGraphType: 'profile',
  });
}

function partyLine(name: string, party?: string | null): string {
  return party ? `${name} (${party})` : name;
}

export default async function PolitikerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const resolvedTab =
    tabParam === 'forslag' || tabParam === 'saksordfoerer' || tabParam === 'temaer'
      ? 'saker'
      : tabParam === 'svar'
        ? 'sporsmal'
        : tabParam;
  const activeTab = isPolitikerTabId(resolvedTab ?? null) ? resolvedTab! : 'oversikt';
  const politikere = await getPolitikereOversikt();
  const rep = politikere.find((r) => String(r.id) === String(id));

  if (!rep) {
    notFound();
  }

  const profile = await getPolitikerProfileData(String(rep.id), rep);
  const partyPromises = await loadPartyPromisesForPoliticianParty(rep.parti?.id?.trim() ?? null);
  const partyName = rep.parti?.navn?.trim() ?? 'partiet';
  const stemmerSaker =
    profile.allSaker.length > 0
      ? profile.allSaker
      : [...profile.broughtUpSaker, ...profile.saksordfoererSaker];

  const stemmerContent =
    activeTab === 'stemmer' ? (
      <Suspense fallback={<PolitikerStemmerLoading />}>
        <PolitikerStemmerServerPanel rep={rep} saker={stemmerSaker} />
      </Suspense>
    ) : null;

  const mediaAppearances =
    activeTab === 'media' ? await loadPoliticianMediaAppearances(String(rep.id)) : [];

  const mediaContent =
    activeTab === 'media' ? (
      <PolitikerMediaPanel
        politicianName={[rep.fornavn, rep.etternavn].filter(Boolean).join(' ').trim()}
        appearances={mediaAppearances}
      />
    ) : null;

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl py-12 text-center text-muted-foreground">Laster profil…</div>}>
      <RybbitPoliticianView politicianId={String(rep.id)} />
      <PolitikerProfileShell
        rep={rep}
        profile={profile}
        stemmerContent={stemmerContent}
        mediaContent={mediaContent}
        partyPromisesSection={
          <PolitikerPartyPromisesSection partyName={partyName} promises={partyPromises} />
        }
      />
    </Suspense>
  );
}
