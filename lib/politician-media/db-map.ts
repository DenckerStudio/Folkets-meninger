import type { PoliticianMediaAppearance, PoliticianMediaAppearanceRow } from '@/lib/politician-media/types';

export function mapPoliticianMediaAppearanceRow(row: PoliticianMediaAppearanceRow): PoliticianMediaAppearance {
  return {
    id: row.id,
    topic: row.topic,
    episodeTitle: row.episode_title,
    airDate: row.air_date,
    summaryStance: row.summary_stance,
    sourceUrl: row.source_url,
  };
}