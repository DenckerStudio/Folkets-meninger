import type { SakArgumentsBundle, SakArgumentItem } from '@/lib/sak/arguments/types';
import { extractMerknadArguments, type MerknadChunk } from '@/lib/sak/arguments/extract-merknader';

const MAX_PER_SIDE = 8;

function rankArgument(item: SakArgumentItem): number {
  const support = item.supportCount ?? 0;
  if (support > 0) return support * 10_000 + item.text.length;
  return item.text.length;
}

function capSide(items: SakArgumentItem[]): { for: SakArgumentItem[]; mot: SakArgumentItem[] } {
  const sorted = [...items].sort((a, b) => rankArgument(b) - rankArgument(a));
  return {
    for: sorted.filter((item) => item.side === 'for').slice(0, MAX_PER_SIDE),
    mot: sorted.filter((item) => item.side === 'mot').slice(0, MAX_PER_SIDE),
  };
}

function dedupeItems(items: SakArgumentItem[]): SakArgumentItem[] {
  const seen = new Set<string>();
  const out: SakArgumentItem[] = [];
  for (const item of items) {
    const key = `${item.side}:${item.text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function buildSakArgumentsBundle(args: {
  sakId: string;
  merknadChunks: readonly MerknadChunk[];
  mapForItems?: readonly SakArgumentItem[];
  mapMotItems?: readonly SakArgumentItem[];
}): SakArgumentsBundle {
  const combined = dedupeItems([
    ...(args.mapForItems ?? []),
    ...(args.mapMotItems ?? []),
    ...extractMerknadArguments(args.sakId, args.merknadChunks),
  ]);

  const { for: forItems, mot: motItems } = capSide(combined);

  return { for: forItems, mot: motItems, emptyMessage: null };
}

export function sakArgumentsHasContent(bundle: SakArgumentsBundle): boolean {
  return bundle.for.length > 0 || bundle.mot.length > 0;
}