import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { SOME_DRAFTS_INBOX_E2E_FIXTURES } from '@/lib/admin/publishing-studio/some-drafts-inbox-e2e-fixtures';

export const dynamic = 'force-dynamic';

export default function PubliseringsstudioSomeInboxE2ePage() {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1') {
    notFound();
  }

  const capabilities = loadPublishingStudioCapabilities();

  return (
    <div className="p-4" data-testid="publiseringsstudio-some-inbox-e2e">
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster publiseringsstudio …</p>}
      >
        <PublishingStudioClient
          initialTab="some"
          capabilities={{
            ...capabilities,
            some: {
              ...capabilities.some,
              postizSyncAvailable: true,
              postizAdminUrl: capabilities.some.postizAdminUrl ?? 'https://postiz.example',
            },
          }}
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
      </Suspense>
    </div>
  );
}