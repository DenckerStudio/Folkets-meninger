import { godkjenningHref, type GodkjenningInboxType } from '@/lib/admin/hub-routes';

export const VURDER_TABS = [
  { id: 'reels', label: 'Systemutkast' },
  { id: 'blogg', label: 'Blogginnlegg' },
  { id: 'sammendrag', label: 'Sammendrag' },
  { id: 'sak-utkast', label: 'Sak-utkast' },
  { id: 'oversettelser', label: 'Oversettelser' },
] as const;

export type VurderTabId = (typeof VURDER_TABS)[number]['id'];

const VURDER_TAB_TO_GODKJENNING: Record<
  VurderTabId,
  Exclude<GodkjenningInboxType, 'alle'> | null
> = {
  reels: null,
  blogg: 'blogginnlegg',
  sammendrag: 'sammendrag',
  'sak-utkast': 'sak-utkast',
  oversettelser: 'oversettelser',
};

export function parseVurderTab(value: string | null | undefined): VurderTabId {
  switch (value) {
    case 'reels':
    case 'blogg':
    case 'sammendrag':
    case 'sak-utkast':
    case 'oversettelser':
      return value;
    default:
      return 'reels';
  }
}

export function adminVurderHref(tab: VurderTabId, pollId?: string): string {
  const mapped = VURDER_TAB_TO_GODKJENNING[tab];
  if (mapped == null) {
    return godkjenningHref();
  }
  const extra: Record<string, string> = {};
  const id = pollId?.trim();
  if (id) extra.pollId = id;
  return godkjenningHref(mapped, extra);
}