export type SakSprak = 'nb' | 'nn';

export type PublishedIssueTranslation = {
  lang: SakSprak;
  title: string | null;
  summary: string | null;
};