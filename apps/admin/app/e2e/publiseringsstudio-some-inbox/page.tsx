import { notFound } from 'next/navigation';
import { PubliseringsstudioSomeInboxE2eHarness } from '@/admin-components/publiseringsstudio-some-inbox-e2e-harness';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';

export const dynamic = 'force-dynamic';

export default function PubliseringsstudioSomeInboxE2ePage() {
  if (process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1') {
    notFound();
  }

  const capabilities = loadPublishingStudioCapabilities();

  return <PubliseringsstudioSomeInboxE2eHarness capabilities={capabilities} />;
}