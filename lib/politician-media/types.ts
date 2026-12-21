export type PoliticianMediaAppearanceRow = {
  id: string;
  politician_id: string;
  source: string;
  episode_prf_id: string;
  episode_title: string;
  air_date: string;
  topic: string;
  summary_stance: string;
  source_url: string;
};

export type PoliticianMediaAppearance = {
  id: string;
  topic: string;
  episodeTitle: string;
  airDate: string;
  summaryStance: string;
  sourceUrl: string;
};