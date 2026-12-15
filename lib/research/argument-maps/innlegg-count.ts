export const ARGUMENT_SOURCE_TYPES = [
  'innlegg',
  'merknad',
  'innstilling',
  'ekstern',
] as const;

export type ArgumentSourceType = (typeof ARGUMENT_SOURCE_TYPES)[number];

export type ArgumentSourceRow = {
  title: string;
  url: string;
  source_type: ArgumentSourceType;
};

export type ArgumentInnleggCountInput = {
  count: number;
  innlegg_count?: number;
  sources?: readonly ArgumentSourceRow[];
};

/** Antall innlegg som skal vises og lagres: eksplisitt felt, ellers count, ellers antall innlegg-kilder. */
export function resolveInnleggCount(input: ArgumentInnleggCountInput): number {
  if (
    typeof input.innlegg_count === 'number' &&
    Number.isFinite(input.innlegg_count) &&
    input.innlegg_count >= 0
  ) {
    return Math.trunc(input.innlegg_count);
  }

  const fromSources =
    input.sources && input.sources.length > 0 ? countInnleggSources(input.sources) : null;

  if (typeof input.count === 'number' && Number.isFinite(input.count) && input.count > 0) {
    return Math.trunc(input.count);
  }
  if (fromSources != null && fromSources > 0) {
    return fromSources;
  }
  if (typeof input.count === 'number' && Number.isFinite(input.count) && input.count >= 0) {
    return Math.trunc(input.count);
  }
  return 0;
}

export function countInnleggSources(sources: readonly ArgumentSourceRow[]): number {
  return sources.filter((source) => source.source_type === 'innlegg').length;
}

/** Synkroniser count med beregnet innlegg-tall før RPC (n8n kan sende begge). */
export function normalizeArgumentInnleggFields<T extends ArgumentInnleggCountInput>(row: T): T {
  const innlegg = resolveInnleggCount(row);
  return {
    ...row,
    count: innlegg,
    ...(row.innlegg_count != null ? { innlegg_count: innlegg } : {}),
  };
}