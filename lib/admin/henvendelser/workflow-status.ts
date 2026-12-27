import type { ContactMessageStatus } from '@/lib/admin/contact-messages/constants';
import type { SiteFeedbackStatus } from '@/lib/admin/site-feedback/constants';

export const HENVENDELSE_WORKFLOW_FILTERS = ['all', 'ulest', 'under_arbeid', 'lost'] as const;
export type HenvendelseWorkflowFilter = (typeof HENVENDELSE_WORKFLOW_FILTERS)[number];

export type HenvendelseTab = 'innspill' | 'kontakt';

const WORKFLOW_LABELS: Record<Exclude<HenvendelseWorkflowFilter, 'all'>, string> = {
  ulest: 'Ulest',
  under_arbeid: 'Under arbeid',
  lost: 'Løst',
};

export function henvendelseWorkflowLabel(
  filter: Exclude<HenvendelseWorkflowFilter, 'all'>,
): string {
  return WORKFLOW_LABELS[filter];
}

export function isHenvendelseWorkflowFilter(value: unknown): value is HenvendelseWorkflowFilter {
  return (
    typeof value === 'string' &&
    (HENVENDELSE_WORKFLOW_FILTERS as readonly string[]).includes(value)
  );
}

export function isHenvendelseTab(value: unknown): value is HenvendelseTab {
  return value === 'innspill' || value === 'kontakt';
}

/** Map felles filter til lagret site_feedback-status (én verdi). */
export function siteFeedbackStatusForWorkflow(
  workflow: HenvendelseWorkflowFilter,
): SiteFeedbackStatus | 'all' {
  switch (workflow) {
    case 'all':
      return 'all';
    case 'ulest':
      return 'ny';
    case 'under_arbeid':
      return 'lest';
    case 'lost':
      return 'besvart';
    default: {
      const _exhaustive: never = workflow;
      return _exhaustive;
    }
  }
}

/** Kontakt: «løst» inkluderer arkivert. */
export function contactMessageStatusesForWorkflow(
  workflow: HenvendelseWorkflowFilter,
): ContactMessageStatus[] | 'all' {
  switch (workflow) {
    case 'all':
      return 'all';
    case 'ulest':
      return ['ny'];
    case 'under_arbeid':
      return ['lest'];
    case 'lost':
      return ['besvart', 'arkivert'];
    default: {
      const _exhaustive: never = workflow;
      return _exhaustive;
    }
  }
}

export function workflowFromSiteFeedbackStatus(
  status: SiteFeedbackStatus,
): Exclude<HenvendelseWorkflowFilter, 'all'> {
  switch (status) {
    case 'ny':
      return 'ulest';
    case 'lest':
      return 'under_arbeid';
    case 'besvart':
      return 'lost';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function workflowFromContactMessageStatus(
  status: ContactMessageStatus,
): Exclude<HenvendelseWorkflowFilter, 'all'> {
  switch (status) {
    case 'ny':
      return 'ulest';
    case 'lest':
      return 'under_arbeid';
    case 'besvart':
    case 'arkivert':
      return 'lost';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}