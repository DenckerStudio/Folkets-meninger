import type { GodkjenningInboxType } from '@/lib/admin/hub-routes';
import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';

/** Alle utkasttyper vises i én samlet kø (ingen separat innboks-panel). */
export function godkjenningTypeUsesEditorialQueue(_type: GodkjenningInboxType): boolean {
  return true;
}

/** @deprecated Separat gjennomgangspanel er slått sammen med split-view i køen. */
export function godkjenningTypeUsesReviewPanel(_type: GodkjenningInboxType): boolean {
  return false;
}

export function mapGodkjenningTypeToEditorialQueue(
  type: GodkjenningInboxType,
): EditorialQueueContentType[] | null {
  switch (type) {
    case 'alle':
      return null;
    case 'blogg-redaksjon':
      return ['blogginnlegg', 'om-folkets-meninger', 'debattutkast'];
    case 'saker-avstemninger':
      return ['sak-utkast', 'avstemningsutkast'];
    case 'vurdering':
      return ['sammendrag', 'oversettelse'];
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
    case 'sammendrag':
      return ['sammendrag'];
    case 'oversettelser':
      return ['oversettelse'];
    case 'vekkerklokke-rapport':
      return ['vekkerklokke-rapport'];
    case 'innspill-forslag':
      return ['innspill-forslag'];
    case 'publisering':
      return ['some-utkast', 'nyhetsbrev-utkast'];
    default:
      return null;
  }
}

/** Komma-separert `type` til `/api/admin/redaksjonspult/queue`, eller `alle`. */
export function godkjenningQueueTypeFilterParam(type: GodkjenningInboxType): string {
  const mapped = mapGodkjenningTypeToEditorialQueue(type);
  if (!mapped || mapped.length === 0) return 'alle';
  return mapped.join(',');
}

export const GODKJENNING_QUEUE_FILTER_OPTIONS: Array<{
  value: GodkjenningInboxType;
  label: string;
}> = [
  { value: 'alle', label: 'Alle' },
  { value: 'blogg-redaksjon', label: 'Blogg og debatt' },
  { value: 'blogginnlegg', label: 'Blogginnlegg' },
  { value: 'saker-avstemninger', label: 'Saker og avstemninger' },
  { value: 'vurdering', label: 'Sammendrag og oversettelser' },
  { value: 'vekkerklokke-rapport', label: 'Vekkerklokke-rapporter' },
  { value: 'innspill-forslag', label: 'Innspill-forslag' },
  { value: 'publisering', label: 'SoMe og nyhetsbrev' },
];