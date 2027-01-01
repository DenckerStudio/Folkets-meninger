'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ProfileCard } from '@/components/profile/profile-card';
import { ProfilePublicSettings } from '@/components/profile/profile-public-settings';
import { STANCE_PROFILE_PRIVACY_SUMMARY } from '@/lib/copy/stance-privacy';
import { PoliticalConsentSettings } from '@/components/consent/political-consent-settings';
import { FormbricksConsentSettings } from '@/components/formbricks/formbricks-consent-settings';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { routes } from '@/lib/routes';
import { ArrowRight } from 'lucide-react';

type ProfilePrivacyProps = {
  userId: string;
  /** På Min side → Personvern rendres sletting via account-deletion-slot. */
  accountDeletionPlacement?: 'none' | 'link';
};

/** Privacy layout with independently owned, authenticated settings controls. */
export function ProfilePrivacyView({
  accountDeletionPlacement = 'link', children,
}: { accountDeletionPlacement?: ProfilePrivacyProps['accountDeletionPlacement']; children: ReactNode }) {
  return (
    <div data-fm-political-ui="" className="rr-mask space-y-6">
      <ProfileCard title="Dine opplysninger" description="Du kan be om innsyn, retting eller kopi av personopplysningene dine.">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href={`${routes.innspill}?kategori=personvern`} className="inline-flex min-h-11 items-center gap-2 font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Be om innsyn eller kopi <ArrowRight className="size-4" aria-hidden />
          </Link>
          {accountDeletionPlacement === 'none' ? (
            <a href="#slett-konto" className="inline-flex min-h-11 items-center font-medium text-destructive underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Slett kontoen min
            </a>
          ) : null}
          <Link href={routes.personvern} className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Les personvernerklæringen
          </Link>
        </div>
      </ProfileCard>

      {children}

      <ProfileCard title="Slik beskytter vi deg">
        <ol className="space-y-4">
          {[
            {
              step: '1',
              title: 'Konto og innlogging',
              body: 'Navn og e-post brukes til konto, innlogging og navngitte innlegg du selv publiserer. Vi gjør ikke BankID-verifisering.',
            },
            {
              step: '2',
              title: 'Holdninger og avstemninger',
              body: STANCE_PROFILE_PRIVACY_SUMMARY,
            },
            {
              step: '3',
              title: 'Drift og synlighet',
              body: 'App og database driftes på server i Norge. Offentlig aktivitet på profilen er av som standard. Se personvernerklæringen for underleverandører.',
            },
          ].map((item) => (
            <li key={item.step} className="flex gap-3">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                {item.step}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </ProfileCard>

      {accountDeletionPlacement === 'link' ? (
        <ProfileCard
          title="Slett kontoen min"
          description="Permanent sletting i tråd med GDPR. Dette kan ikke angres."
        >
          <p className="text-sm text-muted-foreground">
            Kontosletting gjør du under Innstillinger → Personvern og konto.
          </p>
          <p className="mt-3">
            <Link
              href={minSideSectionHref('personvern')}
              className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline"
            >
              Gå til personvern og konto
            </Link>
          </p>
        </ProfileCard>
      ) : null}
    </div>
  );
}

export function ProfilePrivacy({ userId, accountDeletionPlacement = 'link' }: ProfilePrivacyProps) {
  return (
    <ProfilePrivacyView accountDeletionPlacement={accountDeletionPlacement}>
      <PoliticalConsentSettings userId={userId} />
      <ProfilePublicSettings userId={userId} />
      <FormbricksConsentSettings />
    </ProfilePrivacyView>
  );
}
