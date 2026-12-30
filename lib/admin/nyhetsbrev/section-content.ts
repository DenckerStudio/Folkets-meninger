import type { NyhetsbrevBlockMeta, NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

export const NYHETSBREV_EMPTY_SECTIONS_WARNING =
  'Ingen innholdsseksjoner med elementer — utkastet er ikke sendbart før innhold er lagt til.';

/** Resolved items that should appear under a block in e-post / forhåndsvisning. */
export function resolveNyhetsbrevBlockItems(
  block: NyhetsbrevBlockMeta,
  items: NyhetsbrevDraftItem[],
): NyhetsbrevDraftItem[] {
  return block.itemIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is NyhetsbrevDraftItem => Boolean(item))
    .filter((item) => nyhetsbrevItemIsRenderable(item));
}

export function nyhetsbrevItemIsRenderable(item: NyhetsbrevDraftItem): boolean {
  if (item.kind === 'stats') {
    return Boolean(item.teaser?.trim());
  }
  return Boolean(item.title.trim());
}

export function nyhetsbrevBlockHasRenderableContent(
  block: NyhetsbrevBlockMeta,
  items: NyhetsbrevDraftItem[],
): boolean {
  return resolveNyhetsbrevBlockItems(block, items).length > 0;
}

export function nyhetsbrevFilterRenderableBlocks(
  blocks: NyhetsbrevBlockMeta[],
  items: NyhetsbrevDraftItem[],
): NyhetsbrevBlockMeta[] {
  return blocks.filter((block) => nyhetsbrevBlockHasRenderableContent(block, items));
}

export function nyhetsbrevHasAnyRenderableContentSection(
  blocks: NyhetsbrevBlockMeta[],
  items: NyhetsbrevDraftItem[],
): boolean {
  return nyhetsbrevFilterRenderableBlocks(blocks, items).length > 0;
}