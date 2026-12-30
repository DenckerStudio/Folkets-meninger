'use client';

import Link from 'next/link';
import { ProfileCard } from '@/components/profile/profile-card';
import { FormbricksConsentControls } from '@/components/formbricks/formbricks-consent-controls';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import { routes } from '@/lib/routes';

export function FormbricksConsentSettings() {
  if (!isFormbricksEnabled()) return null;

  return (
    <ProfileCard
      title="Tilbakemeldingsundersøkelser"
      description="Anonyme spørreundersøkelser på nettstedet, uten kobling til e-post eller konto."
    >
      <p className="text-sm text-muted-foreground">
        Når dette er på, kan vi vise korte undersøkelser og tilbakemeldingsskjema på siden etter lesing eller søk.
        Du kan når som helst slå det av. Se også{' '}
        <Link href={routes.personvern} className="font-medium text-brand hover:underline">
          personvernerklæringen
        </Link>
        .
      </p>
      <FormbricksConsentControls className="mt-4" />
    </ProfileCard>
  );
}
