import { notFound } from 'next/navigation';
import { PubliseringsstudioFlowE2eHarness } from '@/components/admin/publishing-studio/publiseringsstudio-flow-e2e-harness';
import { isPublishingStudioFlowE2eMode } from '@/lib/admin/publishing-studio/e2e-flow-mode';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';

export const dynamic = 'force-dynamic';

export default function PubliseringsstudioFlowE2ePage() {
  if (!isPublishingStudioFlowE2eMode()) {
    notFound();
  }

  return <PubliseringsstudioFlowE2eHarness capabilities={loadPublishingStudioCapabilities()} />;
}