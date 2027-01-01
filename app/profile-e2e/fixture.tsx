'use client';

import { useState, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { MinSideLayoutView } from '@/components/min-side/min-side-layout';
import { MinSideSettingsLayout } from '@/components/min-side/min-side-settings-layout';
import { MinSideOverviewPanel } from '@/components/min-side/min-side-overview-panel';
import { ProfilePrivacyView } from '@/components/profile/profile-privacy';
import { ProfileCard } from '@/components/profile/profile-card';
import { ProfileNotifications } from '@/components/profile/profile-notifications';
import { ProfileStanceHistory } from '@/components/profile/profile-stance-history';
import { ProfileVoteHistory } from '@/components/profile/profile-vote-history';
import { PageHeader } from '@/components/page-header';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { resolveMinSideSectionId } from '@/lib/min-side/sections';
import { resolveMinSideSettingsSection } from '@/lib/min-side/settings';
import { getUserPointsProgress } from '@/lib/user-points-levels';
import type { NotificationFrequency } from '@/lib/notifications/channels';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

const fixtureUser: User = {
  id: 'synthetic-profile-layout-fixture',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: { full_name: 'Syntetisk profilbruker med et uvanlig langt visningsnavn', internal: 'PRIVATE_FIXTURE_MARKER' },
  email: 'private-profile-fixture@example.invalid',
  created_at: '2026-12-01T00:00:00Z',
};
const fixtureImpact: UserProfileImpact = {
  opinionatedIssueCount: 6,
  majorityAlignment: { alignedCount: 2, comparableCount: 3, percent: 67 },
  pollIssues: [
    { issueId: 'synthetic-issue', title: 'En syntetisk sak med en lang tittel som må brytes over flere linjer på små skjermer' },
  ],
};

function fixtureHref(profileHref: string): string {
  return `/profile-e2e?path=${encodeURIComponent(profileHref)}`;
}

/** Layout fixture only: authenticated controllers are never instantiated. All data and actions are local. */
export function ProfileLayoutFixture({ path }: { path: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(false);
  const [frequency, setFrequency] = useState<NotificationFrequency>('weekly');
  const [saved, setSaved] = useState(false);
  const active = resolveMinSideSectionId(path.split('?')[0]);
  const section = resolveMinSideSettingsSection(new URLSearchParams(path.split('?')[1] ?? '').get('del'));

  // Real profile cards retain canonical destination attributes, but fixture clicks only navigate in the fixture.
  const onFixtureLink = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    const href = link?.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('/profile-e2e?')) return;
    event.preventDefault();
    if (href === '/dashboard/min-side' || href.startsWith('/dashboard/min-side/')) router.push(fixtureHref(href));
  };

  return (
    <div data-testid="profile-layout-fixture" onClickCapture={onFixtureLink} className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <DashboardPage>
        <p className="mb-2 text-xs text-muted-foreground" role="note">Syntetisk profiltest. Ingen konto, persondata eller lagring.</p>
        <MinSideLayoutView activeId={active} mapHref={fixtureHref}>
          {active === 'paavirkning' ? (
            <MinSideOverviewPanel user={fixtureUser} impact={fixtureImpact} points={40}
              pointsProgress={getUserPointsProgress(40)}
              badges={[{ id: 'informert_borger', earnedAt: '2026-12-31T00:00:00Z' }]}
              isStemmePlus={false} showAdminLink={false} />
          ) : active === 'mine-holdninger' ? (
            <div className="space-y-6">
              <PageHeader as="h2" title="Mine holdninger" description="Holdninger på saker og stemmer i avstemninger." />
              {/* Empty history intentionally does not request stance-issue updates. */}
              <ProfileStanceHistory items={[]} loading={false} />
              <ProfileVoteHistory items={[{ stortinget_issue_id: 'synthetic-issue', title: fixtureImpact.pollIssues[0].title, voted_at: '2026-12-31T12:00:00Z' }]} loading={false} />
            </div>
          ) : active === 'innstillinger' ? (
            <MinSideSettingsLayout activeSection={section} mapHref={fixtureHref}>
              {section === 'personvern' ? (
                <>
                  <ProfilePrivacyView accountDeletionPlacement="none">
                    <ProfileCard title="Samtykke til politiske holdninger" description="Syntetisk, skrivebeskyttet test av personvernkortet.">
                      <p className="text-sm text-muted-foreground">Lagring av holdninger og stemmer: Nei</p>
                    </ProfileCard>
                    <ProfileCard title="Offentlig profil" description="Syntetisk testverdi: privat.">
                      <p className="text-sm text-muted-foreground">Del aktivitet: Privat</p>
                    </ProfileCard>
                  </ProfilePrivacyView>
                  <div id="slett-konto" className="scroll-mt-24">
                    <ProfileCard title="Slett kontoen min" description="Syntetisk plassering. Ingen sletting er mulig i testflaten.">
                      <button type="button" disabled className="min-h-11 rounded-lg border border-border px-4 text-sm text-muted-foreground">Slett konto (deaktivert)</button>
                    </ProfileCard>
                  </div>
                </>
              ) : section === 'varsler' ? (
                <>
                  <ProfileNotifications emailEnabled={email} onEmailEnabledChange={setEmail} frequency={frequency}
                    onFrequencyChange={setFrequency} saving={false} onSave={async () => { setSaved(true); }} isStemmePlus={false} />
                  {saved ? <p role="status">Kun syntetisk valg. Ingenting er lagret.</p> : null}
                </>
              ) : (
                <ProfileCard title="Preferanser" description="Oppsett og visuell navigasjon. Innstillinger som krever konto er deaktivert i denne testflaten." >
                  <p className="text-sm text-muted-foreground">Syntetisk forhåndsvisning.</p>
                </ProfileCard>
              )}
            </MinSideSettingsLayout>
          ) : (
            <ProfileCard title={active === 'hjertesaker' ? 'Hjertesaker' : 'Partiene nærmest deg'} description="Navigasjonskontroll i syntetisk testflate. Personlige datakilder er ikke koblet til.">
              <p className="text-sm text-muted-foreground">Ingen reelle brukerdata.</p>
            </ProfileCard>
          )}
        </MinSideLayoutView>
      </DashboardPage>
    </div>
  );
}
