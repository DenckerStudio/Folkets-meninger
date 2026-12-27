import type { ContactMessageStatus } from '@/lib/admin/contact-messages/constants';
import type { SiteFeedbackStatus } from '@/lib/admin/site-feedback/constants';
import {
  isHenvendelseWorkflowFilter,
  type HenvendelseWorkflowFilter,
} from '@/lib/admin/henvendelser/workflow-status';

const LEGACY_STATUS_TO_WORKFLOW: Record<
  SiteFeedbackStatus | ContactMessageStatus,
  HenvendelseWorkflowFilter
> = {
  ny: 'ulest',
  lest: 'under_arbeid',
  besvart: 'lost',
  arkivert: 'lost',
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Les workflow fra URL (`workflow` eller legacy `status` fra gamle lister). */
export function parseHenvendelserInitialWorkflow(
  params: Record<string, string | string[] | undefined>,
): HenvendelseWorkflowFilter {
  const workflowRaw = firstParam(params.workflow);
  if (isHenvendelseWorkflowFilter(workflowRaw)) {
    return workflowRaw;
  }

  const statusRaw = firstParam(params.status);
  if (typeof statusRaw === 'string' && statusRaw !== 'all' && statusRaw in LEGACY_STATUS_TO_WORKFLOW) {
    return LEGACY_STATUS_TO_WORKFLOW[statusRaw as keyof typeof LEGACY_STATUS_TO_WORKFLOW];
  }

  return 'all';
}