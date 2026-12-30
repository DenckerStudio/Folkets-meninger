export type NyhetsbrevRejectPath =
  | 'editable'
  | 'godkjent_inflight'
  | 'listmonk_cancel_required'
  | 'not_allowed';

/**
 * Bestemmer hvordan et nyhetsbrev-utkast kan avvises før atomisk DB-oppdatering.
 */
export function classifyNyhetsbrevReject(
  workflowStatus: string,
  listmonkCampaignRef: string | null,
): NyhetsbrevRejectPath {
  const ref = listmonkCampaignRef?.trim();
  if (workflowStatus === 'scheduled') {
    return ref ? 'listmonk_cancel_required' : 'not_allowed';
  }
  if (workflowStatus === 'godkjent') {
    return ref ? 'listmonk_cancel_required' : 'godkjent_inflight';
  }
  if (workflowStatus === 'draft' || workflowStatus === 'til_godkjenning') {
    return 'editable';
  }
  return 'not_allowed';
}