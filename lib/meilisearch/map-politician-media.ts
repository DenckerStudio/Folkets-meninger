import { routes } from '@/lib/routes';
import {
  meiliDocumentId,
  type MeiliCrossSearchDocument,
} from '@/lib/meilisearch/types';

export type PoliticianMediaMeiliRow = {
  id: string;
  politician_id: string;
  source: string;
  episode_title: string;
  air_date: string;
  topic: string;
  summary_stance: string;
  source_url: string;
};

export function mapPoliticianMediaAppearanceToMeiliDocument(
  row: PoliticianMediaMeiliRow,
  politicianName: string | null,
): MeiliCrossSearchDocument {
  const airMs = Date.parse(row.air_date);
  const rawSource = row.source?.trim().toLowerCase() ?? '';
  const sourceLabel =
    rawSource.includes('nrk') || rawSource.includes('debatten')
      ? NRK_DEBATTEN_SOURCE_LABEL
      : row.source?.trim() || NRK_DEBATTEN_SOURCE_LABEL;
  const title = row.episode_title?.trim() || row.topic?.trim() || 'NRK Debatten';
  const excerpt = row.summary_stance?.trim() || row.topic?.trim() || '';
  const politicianId = row.politician_id.trim();

  return {
    id: meiliDocumentId('politiker_media', row.id),
    kind: 'politiker_media',
    title,
    excerpt,
    href: `${routes.politiker(politicianId)}?tab=media`,
    sourceLabel,
    politicianId,
    politicianName: politicianName?.trim() || null,
    topic: row.topic?.trim() || null,
    airDate: Number.isFinite(airMs) ? airMs : null,
    publishedAt: Number.isFinite(airMs) ? airMs : null,
  };
}

export const NRK_DEBATTEN_SOURCE_LABEL = 'NRK Debatten';