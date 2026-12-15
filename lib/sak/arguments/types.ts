export type SakArgumentSide = 'for' | 'mot';

export type SakArgumentSourceKind = 'innstilling' | 'merknad' | 'mening' | 'debatt';

export type SakArgumentSourceLink = {
  title: string;
  href: string;
};

export type SakArgumentSource = {
  kind: SakArgumentSourceKind;
  label: string;
  href?: string | null;
  links?: SakArgumentSourceLink[];
  /** In-page anchor / scroll target on sak page */
  anchorId?: string | null;
  documentId?: string | null;
};

export type SakArgumentItem = {
  id: string;
  side: SakArgumentSide;
  text: string;
  source: SakArgumentSource;
  /** Opinion aggregates only: number of matching public points */
  supportCount?: number;
};

export type SakArgumentsBundle = {
  for: SakArgumentItem[];
  mot: SakArgumentItem[];
  emptyMessage: string | null;
};