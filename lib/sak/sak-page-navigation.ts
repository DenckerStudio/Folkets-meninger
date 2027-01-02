import {
  SAKSBRIEF_DOKUMENTER_ANCHOR_ID,
  SAKSBRIEF_SAMMENDRAG_ANCHOR_ID,
  SAKSBRIEF_STEMMEKART_ANCHOR_ID,
} from '@/lib/sak/anchors';
import { CONTEXT_MODULE_ANCHOR } from './contextual-module';
import { SAK_PAGE_TAB_LABELS, sakPageTabHref, type SakPageTabId } from '@/lib/sak/sak-page-tabs';

export type SakNavigationLink = { id: string; label: string; href: string; expiresAtMs?: number };

/** One navigation row for the brief anchors and all available detail panels. */
export function buildSakNavigationLinks(input: {
  sakPath: string;
  sprak?: string;
  hasStemmekart: boolean;
  hasArguments: boolean;
  contextModuleExpiresAt?: number;
}): SakNavigationLink[] {
  const tabLink = (id: SakPageTabId, anchor: string = SAKSBRIEF_DOKUMENTER_ANCHOR_ID): SakNavigationLink => ({
    id,
    label: SAK_PAGE_TAB_LABELS[id],
    href: `${sakPageTabHref(input.sakPath, id, { sprak: input.sprak })}#${anchor}`,
  });
  const summary: SakNavigationLink = {
    ...tabLink('oversikt', SAKSBRIEF_SAMMENDRAG_ANCHOR_ID),
    id: SAKSBRIEF_SAMMENDRAG_ANCHOR_ID,
    label: 'Oversikt',
  };
  return [
    summary,
    ...(input.hasStemmekart ? [{ id: SAKSBRIEF_STEMMEKART_ANCHOR_ID, label: 'Stemmekart', href: `#${SAKSBRIEF_STEMMEKART_ANCHOR_ID}` }] : []),
    ...(input.hasArguments ? [tabLink('argumenter')] : []),
    tabLink('dokumenter'),
    tabLink('stortinget'),
    tabLink('diskusjon'),
    ...(input.contextModuleExpiresAt != null ? [{ ...tabLink('oversikt', CONTEXT_MODULE_ANCHOR), id: CONTEXT_MODULE_ANCHOR, label: 'For meg', expiresAtMs: input.contextModuleExpiresAt }] : []),
  ];
}
