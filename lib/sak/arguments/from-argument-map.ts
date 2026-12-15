import { createHash } from 'crypto';
import {
  argumentSourceTypeLabel,
  resolveArgumentSourceHref,
} from '@/lib/research/argument-maps/source-href';
import type { ArgumentSourceType } from '@/lib/research/argument-maps/innlegg-count';
import { resolveInnleggCount } from '@/lib/research/argument-maps/innlegg-count';
import type { SakArgumentItem, SakArgumentSide } from '@/lib/sak/arguments/types';

const SOURCE_TYPE_SET = new Set<string>(['innlegg', 'merknad', 'innstilling', 'ekstern']);

export type StoredArgumentMapRow = {
  argument: string;
  count?: number;
  innlegg_count?: number;
  sources?: Array<{ title: string; url: string; source_type: string }>;
};

function stableId(prefix: string, text: string): string {
  return `${prefix}-${createHash('sha256').update(text).digest('hex').slice(0, 10)}`;
}

function parseStoredRow(row: StoredArgumentMapRow): {
  argument: string;
  innleggCount: number;
  links: Array<{ title: string; href: string }>;
} | null {
  const argument = row.argument.trim();
  if (!argument) return null;

  const sources = (row.sources ?? [])
    .map((source) => {
      const title = source.title?.trim() ?? '';
      const url = source.url?.trim() ?? '';
      const sourceType = source.source_type?.trim() ?? '';
      if (!title || !url || !SOURCE_TYPE_SET.has(sourceType)) return null;
      return {
        title,
        href: resolveArgumentSourceHref(sourceType as ArgumentSourceType, url),
      };
    })
    .filter((link): link is { title: string; href: string } => link !== null);

  const innleggCount = resolveInnleggCount({
    count: row.count ?? 0,
    innlegg_count: row.innlegg_count,
    sources: (row.sources ?? []).flatMap((source) => {
      const title = source.title?.trim() ?? '';
      const url = source.url?.trim() ?? '';
      const source_type = source.source_type?.trim() ?? '';
      if (!title || !url || !SOURCE_TYPE_SET.has(source_type)) return [];
      return [{ title, url, source_type: source_type as ArgumentSourceType }];
    }),
  });

  return { argument, innleggCount, links: sources };
}

export function sakItemsFromArgumentMapRows(
  side: SakArgumentSide,
  rows: readonly StoredArgumentMapRow[],
): SakArgumentItem[] {
  const prefix = side === 'for' ? 'kart-for' : 'kart-mot';

  return rows
    .map((raw) => parseStoredRow(raw))
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .map((row) => {
      const primary = row.links[0];

      return {
        id: stableId(prefix, row.argument),
        side,
        text: row.argument,
        supportCount: row.innleggCount > 0 ? row.innleggCount : undefined,
        source: {
          kind: 'debatt' as const,
          label:
            row.innleggCount > 0
              ? `${row.innleggCount} kilder i oppsummeringen`
              : 'Oppsummert fra kilder',
          href: primary?.href ?? null,
          links: row.links.map((link) => ({
            title: link.title || argumentSourceTypeLabel('ekstern'),
            href: link.href,
          })),
        },
      };
    });
}