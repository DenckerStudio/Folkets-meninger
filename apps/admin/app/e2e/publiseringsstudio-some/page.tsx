import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

export const dynamic = 'force-dynamic';

const E2E_DRAFT_ID = '11111111-1111-4111-8111-111111111111';

const initialSomeDraft: SomeDraftRow = {
  id: E2E_DRAFT_ID,
  channel: 'x',
  workflowStatus: 'godkjent',
  bodyText: 'E2E-test: Stortingssak med full setning.',
  linkUrl: 'https://www.folkets-meninger.no/saker/e2e-demo',
  hashtags: ['#folketsmeninger'],
  relatedKind: 'sak',
  relatedId: 'e2e-demo',
  relatedTitle: 'E2E demo-sak',
  scheduledAt: null,
  postizDraftRef: null,
  generationFingerprint: 'sak:e2e-demo:vote:2026-12-27',
  autoSourceKind: 'stortinget_activity',
  internalFactReceipt: { sources: [] },
  caseKey: 'sak:e2e-demo',
  threadParts: [],
  qualityGate: { ok: true, reasons: [] },
  updatedAt: '2026-12-27T12:00:00.000Z',
  createdAt: '2026-12-27T12:00:00.000Z',
};

export default function PubliseringsstudioSomeE2ePage() {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME !== '1') {
    notFound();
  }

  const capabilities = loadPublishingStudioCapabilities();

  return (
    <div className="p-4" data-testid="publiseringsstudio-some-e2e">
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
          initialSomeDrafts={[initialSomeDraft]}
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