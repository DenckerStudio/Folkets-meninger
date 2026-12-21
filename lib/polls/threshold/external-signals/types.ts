export const TOPIC_EXTERNAL_SIGNAL_KINDS = [
  'regjeringen_horing',
  'stortinget_kalender',
  'rss_headline',
  'stortinget_sak',
  'nrk_debatten',
] as const;

export type TopicExternalSignalKind = (typeof TOPIC_EXTERNAL_SIGNAL_KINDS)[number];

export type TopicExternalSignalRow = {
  kind: TopicExternalSignalKind;
  external_id: string;
  title: string;
  url: string;
  source: string;
  published_at: string;
  deadline_at: string | null;
  related_issue_ids: string[] | null;
};