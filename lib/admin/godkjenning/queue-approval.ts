import type {
  EditorialQueueContentType,
  EditorialQueueItem,
  EditorialQueueStatus,
} from '@/lib/admin/redaksjonspult/types';

/** Statuser som betyr «eier må godkjenne nå» i samlet utkastkø. */
export function editorialQueueStatusNeedsOwnerApproval(
  contentType: EditorialQueueContentType,
  status: EditorialQueueStatus,
): boolean {
  switch (contentType) {
    case 'blogginnlegg':
    case 'om-folkets-meninger':
      // Agentens CMS-rolle kan bare opprette nye utkast (ny). De må også
      // være synlige for redaktøren; ingen automatisk publisering.
      return status === 'til_vurdering' || status === 'ny';
    case 'some-utkast':
    case 'nyhetsbrev-utkast':
      return status === 'til_vurdering';
    case 'avstemningsutkast':
      return status === 'til_vurdering' || status === 'utkast';
    case 'sammendrag':
    case 'oversettelse':
    case 'innspill-forslag':
      return status === 'ny';
    case 'sak-utkast':
      return status === 'flagget';
    case 'vekkerklokke-rapport':
      return status === 'utkast';
    case 'debattutkast':
      return status === 'utkast';
    default: {
      const unreachable: never = contentType;
      return unreachable;
    }
  }
}

export function editorialQueueItemNeedsOwnerApproval(item: EditorialQueueItem): boolean {
  return editorialQueueStatusNeedsOwnerApproval(item.contentType, item.status);
}

export function filterEditorialQueueNeedingOwnerApproval(
  items: EditorialQueueItem[],
): EditorialQueueItem[] {
  return items.filter((item) => editorialQueueItemNeedsOwnerApproval(item));
}

/** Arkivvisning: alt som ikke trenger godkjenning nå, men fortsatt sporbar. */
export function editorialQueueItemEligibleForArchiveView(item: EditorialQueueItem): boolean {
  if (editorialQueueItemNeedsOwnerApproval(item)) return false;
  if (item.status === 'avvist' || item.status === 'utløpt') return true;
  return item.status === 'utkast' || item.status === 'ny' || item.status === 'flagget';
}