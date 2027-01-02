import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { includeStudioDraftTarget, pickStudioDraftId, readStudioDraftTarget, studioDraftEntryKey } from '@/lib/admin/publishing-studio/draft-entry';
import type { SomeDraftRow, NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';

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

const secondId = '22222222-2222-4222-8222-222222222222';
const olderId = '33333333-3333-4333-8333-333333333333';
const archivedId = '44444444-4444-4444-8444-444444444444';
const secondSome = { ...initialSomeDraft, id: secondId, bodyText: 'Andre utkast: korrekt valgt sosialtekst.', relatedTitle: 'Andre syntetiske sak', relatedId: 'e2e-second', caseKey: 'sak:e2e-second', generationFingerprint: 'sak:e2e-second:vote:2026-12-27' };
const olderSome = { ...secondSome, id: olderId, bodyText: 'Eldre utkast: funnet utenfor listen.', relatedId: 'e2e-older', caseKey: 'sak:e2e-older' };
const firstNewsletter: NewsletterDraftRow = { id: E2E_DRAFT_ID, workflowStatus: 'draft', draftName: 'Første', subject: 'Første nyhetsbrev', preheader: '', introText: '', bodyHtml: '', weeklySources: null, items: [], scheduledAt: null, listmonkCampaignRef: null, generationFingerprint: null, internalFactReceipt: {}, updatedAt: '2026-12-27T12:00:00.000Z', createdAt: '2026-12-27T12:00:00.000Z' };
const secondNewsletter: NewsletterDraftRow = { ...firstNewsletter, id: secondId, subject: 'Andre nyhetsbrev' };
const olderNewsletter: NewsletterDraftRow = { ...firstNewsletter, id: olderId, subject: 'Eldre nyhetsbrev utenfor listen' };

export default async function PubliseringsstudioSomeE2ePage({ searchParams }: { searchParams: Promise<{ fane?: string; utkast?: string | string[] }> }) {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME !== '1') {
    notFound();
  }

  const params = await searchParams;
  const tab = params.fane === 'nyhetsbrev' ? 'nyhetsbrev' : 'some';
  const target = readStudioDraftTarget(params.utkast);
  const someId = tab === 'some' ? target : null;
  const newsletterId = tab === 'nyhetsbrev' ? target : null;
  const [someDrafts, newsletterDrafts] = await Promise.all([
    includeStudioDraftTarget<SomeDraftRow>(someId === null ? [initialSomeDraft] : [initialSomeDraft, secondSome], someId, async id => ({ draft: id === olderId ? olderSome : id === archivedId ? { ...olderSome, id, workflowStatus: 'arkivert' } : null })),
    includeStudioDraftTarget<NewsletterDraftRow>([firstNewsletter, secondNewsletter], newsletterId, async id => ({ draft: id === olderId ? olderNewsletter : id === archivedId ? { ...olderNewsletter, id, workflowStatus: 'arkivert' } : null })),
  ]);
  const available = target !== null && pickStudioDraftId(tab === 'some' ? someDrafts : newsletterDrafts, target) !== null;
  const capabilities = loadPublishingStudioCapabilities();

  return (
    <div className="p-4" data-testid="publiseringsstudio-some-e2e">
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster publiseringsstudio …</p>}
      >
        <PublishingStudioClient
          key={studioDraftEntryKey(tab, target, available)}
          initialTab={tab}
          capabilities={{
            ...capabilities,
            some: {
              ...capabilities.some,
              postizSyncAvailable: true,
              postizAdminUrl: capabilities.some.postizAdminUrl ?? 'https://postiz.example',
            },
          }}
          initialSomeDrafts={someDrafts}
          initialNewsletterDrafts={newsletterDrafts}
          initialSomeDraftId={someId}
          initialNewsletterDraftId={newsletterId}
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