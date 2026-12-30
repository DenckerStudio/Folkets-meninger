'use client';

import { Suspense } from 'react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { PublishingOpsToolsSection } from '@/components/admin/publishing-studio/publishing-ops-tools-section';
import { PageHeader } from '@/components/page-header';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { SOME_DRAFTS_INBOX_E2E_FIXTURES } from '@/lib/admin/publishing-studio/some-drafts-inbox-e2e-fixtures';

type Props = {
  capabilities: PublishingStudioCapabilities;
};

/** SoMe-innboks E2E med ekte admin-skall (header + bunn-nav). */
export function PubliseringsstudioSomeInboxE2eHarness({ capabilities }: Props) {
  const e2eCapabilities: PublishingStudioCapabilities = {
    ...capabilities,
    storageReady: true,
    some: {
      ...capabilities.some,
      postizSyncAvailable: true,
      postizAdminUrl: capabilities.some.postizAdminUrl ?? 'https://postiz.example',
    },
    newsletter: {
      ...capabilities.newsletter,
      listmonkSyncAvailable: true,
      listmonkAdminUrl: capabilities.newsletter.listmonkAdminUrl ?? 'https://listmonk.example',
    },
  };

  return (
    <AdminE2eShell>
      <div
        className="space-y-4 max-md:space-y-3"
        lang="nb-NO"
        data-testid="publiseringsstudio-some-inbox-e2e"
      >
        <AdminBackLink />
        <PageHeader
          as="h2"
          title="Publiseringsstudio"
          description="Planlegg blogg, SoMe og nyhetsbrev som utkast."
          className="max-md:space-y-1"
        />
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">Laster publiseringsstudio …</p>}
        >
          <PublishingStudioClient
            initialTab="some"
            capabilities={e2eCapabilities}
            initialSomeDrafts={SOME_DRAFTS_INBOX_E2E_FIXTURES}
            initialNewsletterDrafts={[]}
            someTableMissing={false}
            newsletterTableMissing={false}
            seedRelated={null}
            ordVsHandlingDrafts={[]}
            ordVsHandlingTableMissing={false}
            cmsConfigured={false}
            storageConfigured={true}
          />
          <PublishingOpsToolsSection capabilities={e2eCapabilities} searchParams={{}} />
        </Suspense>
      </div>
    </AdminE2eShell>
  );
}