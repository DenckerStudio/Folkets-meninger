export const PUBLISHING_WORKFLOW_STATUSES = ['draft', 'scheduled'] as const;

export type PublishingWorkflowStatus = (typeof PUBLISHING_WORKFLOW_STATUSES)[number];

export function parsePublishingWorkflowStatus(
  value: string | null | undefined,
): PublishingWorkflowStatus {
  return value === 'scheduled' ? 'scheduled' : 'draft';
}

export function resolveWorkflowStatus(input: {
  workflowStatus: PublishingWorkflowStatus;
  scheduledAt: string | null | undefined;
}): PublishingWorkflowStatus {
  if (input.scheduledAt?.trim()) return 'scheduled';
  return input.workflowStatus === 'scheduled' ? 'scheduled' : 'draft';
}

export type WorkflowBadgeTone = 'muted' | 'info';

export function workflowStatusBadge(
  status: PublishingWorkflowStatus,
): { label: string; tone: WorkflowBadgeTone; description: string } {
  if (status === 'scheduled') {
    return {
      label: 'Planlagt utkast',
      tone: 'info',
      description: 'Planlagt tid er kun notat i studioet — ingenting sendes automatisk.',
    };
  }
  return {
    label: 'Utkast',
    tone: 'muted',
    description: 'Lagret som utkast til manuell publisering.',
  };
}

export function formatScheduledAtNb(iso: string | null | undefined): string | null {
  if (!iso?.trim()) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('nb-NO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Oslo',
  }).format(date);
}