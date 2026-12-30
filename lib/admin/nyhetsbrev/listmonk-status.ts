/**
 * Listmonk v6.2.0 status rules (prod): «cancelled» kun fra «running» eller «paused».
 * «scheduled» må først til «draft» (unschedule).
 */
export type ListmonkCampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'running'
  | 'paused'
  | 'cancelled'
  | string;

export function normalizeListmonkCampaignStatus(status: string | undefined): string {
  return (status ?? '').trim().toLowerCase();
}

/** Steg for å stoppe en kampanje trygt (uten direkte scheduled→cancelled). */
export function planListmonkStopStatusSteps(currentStatus: string | undefined): ListmonkCampaignStatus[] {
  const status = normalizeListmonkCampaignStatus(currentStatus);
  if (!status || status === 'draft' || status === 'cancelled') {
    return [];
  }
  if (status === 'scheduled') {
    return ['draft'];
  }
  if (status === 'running' || status === 'paused') {
    return ['cancelled'];
  }
  return ['draft'];
}

export function listmonkAllowsDirectStatusTransition(
  fromStatus: string | undefined,
  toStatus: string,
): boolean {
  const from = normalizeListmonkCampaignStatus(fromStatus);
  const to = normalizeListmonkCampaignStatus(toStatus);
  if (to === 'cancelled') {
    return from === 'running' || from === 'paused';
  }
  if (to === 'scheduled') {
    return from === 'draft' || from === '';
  }
  if (to === 'draft') {
    return from === 'scheduled' || from === 'draft';
  }
  return true;
}