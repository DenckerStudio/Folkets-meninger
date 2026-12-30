export const PUBLISHING_WORKFLOW_STATUSES = [
  'draft',
  'til_godkjenning',
  'godkjent',
  'scheduled',
  'avvist',
  'arkivert',
] as const;

export type PublishingWorkflowStatus = (typeof PUBLISHING_WORKFLOW_STATUSES)[number];

export function parsePublishingWorkflowStatus(
  value: string | null | undefined,
): PublishingWorkflowStatus {
  if (value === 'scheduled') return 'scheduled';
  if (value === 'avvist') return 'avvist';
  if (value === 'til_godkjenning') return 'til_godkjenning';
  if (value === 'godkjent') return 'godkjent';
  if (value === 'arkivert') return 'arkivert';
  return 'draft';
}

export function resolveWorkflowStatus(input: {
  workflowStatus: PublishingWorkflowStatus;
  scheduledAt: string | null | undefined;
}): PublishingWorkflowStatus {
  if (input.workflowStatus === 'avvist') return 'avvist';
  if (input.workflowStatus === 'til_godkjenning') return 'til_godkjenning';
  if (input.workflowStatus === 'godkjent') return 'godkjent';
  if (input.scheduledAt?.trim()) return 'scheduled';
  return input.workflowStatus === 'scheduled' ? 'scheduled' : 'draft';
}

export type WorkflowBadgeTone = 'muted' | 'info';

export function workflowStatusBadge(
  status: PublishingWorkflowStatus,
): { label: string; tone: WorkflowBadgeTone; description: string } {
  if (status === 'til_godkjenning') {
    return {
      label: 'Til godkjenning',
      tone: 'info',
      description: 'Ligger i utkastkøen — Postiz/Listmonk først etter godkjenning.',
    };
  }
  if (status === 'godkjent') {
    return {
      label: 'Godkjent',
      tone: 'info',
      description: 'Klar for manuell overføring til Postiz eller Listmonk som utkast.',
    };
  }
  if (status === 'scheduled') {
    return {
      label: 'Planlagt utkast',
      tone: 'info',
      description: 'Planlagt tid er kun notat i studioet — ingenting sendes automatisk.',
    };
  }
  if (status === 'avvist') {
    return {
      label: 'Avvist',
      tone: 'muted',
      description: 'Skjult fra arbeidslisten — kan gjenåpnes ved å sette status til utkast.',
    };
  }
  return {
    label: 'Utkast',
    tone: 'muted',
    description: 'Lagres lokalt — send til utkastkø når du er klar.',
  };
}

/** Kreves før Postiz/Listmonk-synk fra studio eller API. */
export function publishingDraftApprovedForExternalSync(
  status: PublishingWorkflowStatus,
): boolean {
  return status === 'godkjent';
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