export const ORD_VS_HANDLING_WORKFLOW_STATUSES = [
  'til_vurdering',
  'godkjent_cms',
  'avvist',
] as const;

export type OrdVsHandlingWorkflowStatus = (typeof ORD_VS_HANDLING_WORKFLOW_STATUSES)[number];

export const ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS: Record<
  OrdVsHandlingWorkflowStatus,
  string
> = {
  til_vurdering: 'Til vurdering',
  godkjent_cms: 'Godkjent / sendt til CMS',
  avvist: 'Avvist',
};

export type OrdVsHandlingQueueFilter = 'alle' | OrdVsHandlingWorkflowStatus;

export const ORD_VS_HANDLING_QUEUE_FILTER_OPTIONS: Array<{
  value: OrdVsHandlingQueueFilter;
  label: string;
}> = [
  { value: 'alle', label: 'Alle' },
  { value: 'til_vurdering', label: ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS.til_vurdering },
  { value: 'godkjent_cms', label: ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS.godkjent_cms },
  { value: 'avvist', label: ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS.avvist },
];

export function filterOrdVsHandlingDraftsByStatus<T extends { workflowStatus: OrdVsHandlingWorkflowStatus }>(
  drafts: T[],
  filter: OrdVsHandlingQueueFilter,
): T[] {
  if (filter === 'alle') return drafts;
  return drafts.filter((draft) => draft.workflowStatus === filter);
}

export function sortOrdVsHandlingDraftsForQueue<T extends {
  workflowStatus: OrdVsHandlingWorkflowStatus;
  updatedAt: string;
}>(drafts: T[]): T[] {
  const statusRank: Record<OrdVsHandlingWorkflowStatus, number> = {
    til_vurdering: 0,
    godkjent_cms: 1,
    avvist: 2,
  };
  return [...drafts].sort((a, b) => {
    const rankDiff = statusRank[a.workflowStatus] - statusRank[b.workflowStatus];
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function isOrdVsHandlingWorkflowStatus(value: string): value is OrdVsHandlingWorkflowStatus {
  return (ORD_VS_HANDLING_WORKFLOW_STATUSES as readonly string[]).includes(value);
}