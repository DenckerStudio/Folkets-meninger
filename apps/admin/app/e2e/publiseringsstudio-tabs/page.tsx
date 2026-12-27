import { notFound } from 'next/navigation';
import { PublishingStudioTabsE2eHarness } from '@/components/admin/publishing-studio/publishing-studio-tabs-e2e-harness';
import { parsePublishingStudioTab } from '@/lib/admin/publishing-studio/navigation';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<{ fane?: string }>;
};

export default async function PubliseringsstudioTabsE2ePage({ searchParams }: PageProps) {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_PAGE !== '1') {
    notFound();
  }

  const params = await searchParams;
  const initialTab = parsePublishingStudioTab(params.fane);

  return <PublishingStudioTabsE2eHarness initialTab={initialTab} />;
}