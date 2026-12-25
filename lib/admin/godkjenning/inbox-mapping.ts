import type { GodkjenningInboxType } from '@/lib/admin/hub-routes';
import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';

const PANEL_ONLY_TYPES: ReadonlySet<GodkjenningInboxType> = new Set([
  'systemutkast',
  'sammendrag',
  'oversettelser',
  'innspill-forslag',
]);

const QUEUE_TYPES: ReadonlySet<GodkjenningInboxType> = new Set([
  'alle',
  'blogginnlegg',
  'om-folkets-meninger',
  'debattutkast',
  'sak-utkast',
  'avstemningsutkast',
]);

export function godkjenningTypeUsesEditorialQueue(type: GodkjenningInboxType): boolean {
  return QUEUE_TYPES.has(type);
}

export function godkjenningTypeUsesReviewPanel(type: GodkjenningInboxType): boolean {
  return PANEL_ONLY_TYPES.has(type);
}

export function mapGodkjenningTypeToEditorialQueue(
  type: GodkjenningInboxType,
): EditorialQueueContentType[] | null {
  switch (type) {
    case 'alle':
      return null;
    case 'blogginnlegg':
      return ['blogginnlegg'];
    case 'om-folkets-meninger':
      return ['om-folkets-meninger'];
    case 'debattutkast':
      return ['debattutkast'];
    case 'sak-utkast':
      return ['sak-utkast'];
    case 'avstemningsutkast':
      return ['avstemningsutkast'];
    default:
      return null;
  }
}

export const GODKJENNING_QUEUE_FILTER_OPTIONS: Array<{
  value: GodkjenningInboxType;
  label: string;
}> = [
  { value: 'alle', label: 'Alle' },
  { value: 'blogginnlegg', label: 'Blogg' },
  { value: 'om-folkets-meninger', label: 'Om Folkets Meninger' },
  { value: 'debattutkast', label: 'Debattutkast' },
  { value: 'sak-utkast', label: 'Sak-utkast' },
  { value: 'avstemningsutkast', label: 'Avstemninger' },
  { value: 'sammendrag', label: 'Sammendrag' },
  { value: 'oversettelser', label: 'Oversettelser' },
  { value: 'innspill-forslag', label: 'Innspill-forslag' },
  { value: 'systemutkast', label: 'Systemutkast' },
];