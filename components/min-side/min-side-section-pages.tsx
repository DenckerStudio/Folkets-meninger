'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { ProfileStanceHistory } from '@/components/profile/profile-stance-history';
import { ProfileValgomat } from '@/components/profile/profile-valgomat';
import { ProfileInterests } from '@/components/profile/profile-interests';
import { ProfileNotifications } from '@/components/profile/profile-notifications';
import { ProfileAppPreferences } from '@/components/profile/profile-app-preferences';
import { ProfileStemmePlus } from '@/components/profile/profile-stemme-plus';
import { ProfilePrivacy } from '@/components/profile/profile-privacy';
import { ProfileVoteHistory, type VoteHistoryItem } from '@/components/profile/profile-vote-history';
import { ProfileFylkePicker } from '@/components/profile/profile-fylke-picker';
import { AccountDeletionSlot } from '@/components/min-side/account-deletion-slot';
import { EmptyState } from '@/components/dashboard/empty-state';
import { useAuth } from '@/hooks/use-auth';
import { useMinSideProfileData } from '@/hooks/use-min-side-profile-data';
import { routes } from '@/lib/routes';
import { loginWithNext } from '@/lib/safe-redirect';
import {
  MIN_SIDE_SETTINGS_DEL_PARAM,
  visibleMinSideSettingsSections,
  minSideSettingsHref,
  resolveMinSideSettingsSection,
  type MinSideSettingsSectionId,
} from '@/lib/min-side/settings';
import { StripeSubscriptionSelfService } from '@/components/profile/stripe-subscription-self-service';
import { isStemmePlusProductPausedPublic } from '@/lib/product/flags';
import { cn } from '@/lib/utils';

function MinSideLoginGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname() ?? routes.minSide;
  if (loading) {
    return <p className="text-center text-sm text-muted-foreground">Laster…</p>;
  }
  if (!user) {
    return (
      <EmptyState
        title="Logg inn for å se Min side"
        description="Du må være logget inn for å se innstillinger og historikk."
        action={
          <Link
            href={loginWithNext(pathname)}
            className="inline-flex min-h-11 items-center rounded-xl bg-brand px-6 py-3 font-medium text-brand-foreground hover:bg-brand/90"
          >
            <LogIn className="mr-2 h-5 w-5" />
            Logg inn
          </Link>
        }
      />
    );
  }
  return children;
}

export function MinSideMineHoldningerPage() {
  const data = useMinSideProfileData();
  const [votes, setVotes] = useState<VoteHistoryItem[]>([]);
  const [votesLoading, setVotesLoading] = useState(true);
  const [votesError, setVotesError] = useState(false);

  useEffect(() => {
    fetch('/api/user/vote-history')
      .then((res) => {
        if (!res.ok) {
          setVotesError(true);
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json === null) return;
        if (Array.isArray(json)) setVotes(json);
        else setVotesError(true);
      })
      .catch(() => setVotesError(true))
      .finally(() => setVotesLoading(false));
  }, []);

  return (
    <MinSideLoginGate>
      <div className="space-y-6">
        <PageHeader
          as="h2"
          title="Mine holdninger"
          description="Holdninger på saker og stemmer i avstemninger."
        />
        <ProfileFylkePicker fylkeCode={data.fylkeCode} onSaved={data.onFylkeSaved} />
        <ProfileStanceHistory items={data.stanceHistory} loading={data.historyLoading} />
        <ProfileVoteHistory items={votes} loading={votesLoading} error={votesError} />
      </div>
    </MinSideLoginGate>
  );
}

export function MinSideHjertesakerPage() {
  const data = useMinSideProfileData();

  return (
    <MinSideLoginGate>
      <div className="space-y-6">
        <PageHeader
          as="h2"
          title="Hjertesaker"
          description="Feed fra temaene du følger, og valg av interesseområder og emner."
        />
        <ProfileInterests
          interestCategories={data.interestCategories}
          onCategoriesChange={data.setInterestCategories}
          interestLabels={data.interestLabels}
          onLabelsChange={data.setInterestLabels}
          saving={data.categoriesSaving}
          labelsSaving={data.labelsSaving}
          onSave={data.onCategoriesSave}
          onLabelsSave={data.onLabelsSave}
        />
      </div>
    </MinSideLoginGate>
  );
}

export function MinSidePartienePage() {
  const data = useMinSideProfileData();
  const engagedCount = data.stanceHistory.filter((item) => item.stance !== 'ikke_interessert').length;

  return (
    <MinSideLoginGate>
      <div className="space-y-6">
        <PageHeader
          as="h2"
          title="Partiene nærmest deg"
          description="Partimatch basert på holdningene dine på saker med partidata."
        />
        <ProfileValgomat stanceCount={engagedCount} />
      </div>
    </MinSideLoginGate>
  );
}

/** @deprecated Use redirect route — kept for import stability during transition. */
export function MinSideStemmerPage() {
  return <MinSideMineHoldningerPage />;
}

export function MinSideInnstillingerPage({
  checkoutConfigured,
  isAdmin,
  userId,
  initialSection,
  publicDonationsEnabled = false,
}: {
  checkoutConfigured: boolean;
  isAdmin: boolean;
  userId: string;
  initialSection: MinSideSettingsSectionId;
  publicDonationsEnabled?: boolean;
}) {
  const searchParams = useSearchParams();
  const delParam = searchParams.get(MIN_SIDE_SETTINGS_DEL_PARAM);
  const activeSection = resolveMinSideSettingsSection(delParam ?? initialSection);

  return (
    <MinSideLoginGate>
      <div className="space-y-6">
        <PageHeader
          as="h2"
          title="Innstillinger"
          description="Preferanser, varsler og personvern på ett sted."
          tourMobileId="profil"
        />

        <nav className="flex flex-wrap gap-2" aria-label="Innstillingsseksjoner">
          {visibleMinSideSettingsSections().map((section) => {
            const active = section.id === activeSection;
            return (
              <Link
                key={section.id}
                href={minSideSettingsHref(section.id)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
                  active
                    ? 'border-brand/40 bg-brand/10 text-brand'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
                aria-current={active ? 'true' : undefined}
              >
                {section.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-6">
          {activeSection === 'preferanser' ? <ProfileAppPreferences /> : null}
          {activeSection === 'varsler' ? (
            <MinSideVarslerSection isStemmePlus={false} />
          ) : null}
          {activeSection === 'stemme-plus' && !isStemmePlusProductPausedPublic() ? (
            <ProfileStemmePlus
              checkoutConfigured={checkoutConfigured}
              isAdmin={isAdmin}
              showByok
            />
          ) : null}
          {activeSection === 'personvern' ? (
            <>
              {isStemmePlusProductPausedPublic() ? <StripeSubscriptionSelfService /> : null}
              {publicDonationsEnabled ? (
                <p className="text-sm text-muted-foreground">
                  <Link href={routes.stott} className="font-medium text-brand hover:underline">
                    Støtt Folkets Meninger
                  </Link>{' '}
                  med frivillig støtte til driften.
                </p>
              ) : null}
              <ProfilePrivacy userId={userId} accountDeletionPlacement="none" />
              <AccountDeletionSlot />
            </>
          ) : null}
        </div>
      </div>
    </MinSideLoginGate>
  );
}

function MinSideVarslerSection({ isStemmePlus }: { isStemmePlus: boolean }) {
  const data = useMinSideProfileData();
  return (
    <ProfileNotifications
      emailEnabled={data.notifEmailEnabled}
      onEmailEnabledChange={data.onNotifEmailChange}
      frequency={data.notifFrequency}
      onFrequencyChange={data.onNotifFrequencyChange}
      saving={data.notifSaving}
      saveError={data.notifError}
      onSave={data.onNotifSave}
      isStemmePlus={data.fullNotificationEntitlements || data.isStemmePlus || isStemmePlus}
    />
  );
}

/** @deprecated Redirect route only. */
export function MinSideVarslerPage() {
  return <MinSideInnstillingerPage checkoutConfigured={false} isAdmin={false} userId="" initialSection="varsler" />;
}

/** @deprecated Redirect route only. */
export function MinSideStemmePlusPage({
  checkoutConfigured,
  isAdmin,
}: {
  checkoutConfigured: boolean;
  isAdmin: boolean;
}) {
  return (
    <MinSideInnstillingerPage
      checkoutConfigured={checkoutConfigured}
      isAdmin={isAdmin}
      userId=""
      initialSection="stemme-plus"
    />
  );
}

/** @deprecated Redirect route only. */
export function MinSideNoklerPage({ isAdmin }: { isAdmin: boolean }) {
  return (
    <MinSideInnstillingerPage
      checkoutConfigured={false}
      isAdmin={isAdmin}
      userId=""
      initialSection="stemme-plus"
    />
  );
}

/** @deprecated Redirect route only. */
export function MinSidePersonvernPage({ userId }: { userId: string }) {
  return (
    <MinSideInnstillingerPage
      checkoutConfigured={false}
      isAdmin={false}
      userId={userId}
      initialSection="personvern"
    />
  );
}