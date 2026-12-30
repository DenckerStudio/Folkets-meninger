import { notFound } from 'next/navigation';
import { PublishingCaseSuggestionsPanel } from '@/components/admin/publishing-studio/publishing-case-suggestions-panel';

export const dynamic = 'force-dynamic';

export default function PubliseringsstudioPublishModalE2ePage() {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_PUBLISH !== '1') {
    notFound();
  }

  return (
    <div className="p-4" data-testid="publiseringsstudio-publish-modal-e2e">
      <PublishingCaseSuggestionsPanel enableCasePublishList />
    </div>
  );
}