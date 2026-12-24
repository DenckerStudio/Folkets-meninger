import { Suspense } from 'react';
import { FrontpageView } from '@/components/frontpage/frontpage-view';
import { LandingAccountDeletedNotice } from '@/components/landing-account-deleted-notice';
import { LandingExpiredLinkNotice } from '@/components/landing-expired-link-notice';
import { JsonLd } from '@/components/blog/json-ld';
import { siteOrganizationJsonLd, siteWebSiteJsonLd } from '@/lib/blog/json-ld';
import { homepageMetadata } from '@/lib/seo/metadata';
import { GlossaryPublicScope } from '@/components/glossary/glossary-public-scope';

export const metadata = homepageMetadata();

/** Folkets forside: levende Stortinget- og debattdata med kort ISR. */
export const revalidate = 300;

export default function LandingPage() {
  return (
    <>
      <JsonLd data={[siteOrganizationJsonLd(), siteWebSiteJsonLd()]} />
      <div className="bg-background">
        <Suspense fallback={null}>
          <LandingAccountDeletedNotice />
          <LandingExpiredLinkNotice />
        </Suspense>
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6" role="status">
              <p className="text-sm text-muted-foreground">Laster forside …</p>
            </div>
          }
        >
          <GlossaryPublicScope>
            <FrontpageView />
          </GlossaryPublicScope>
        </Suspense>
      </div>
    </>
  );
}