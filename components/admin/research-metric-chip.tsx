'use client';

import { cn } from '@/lib/utils';

const chipClass =
  'inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium tabular-nums text-foreground';

type ResearchMetricChipProps = {
  label: string;
  value: string;
  /** Utdypende forklaring for tooltip / tastatur. */
  description?: string;
  className?: string;
};

/**
 * Tallbrikke med synlig etikett og tastaturtilgjengelig aria-label.
 */
export function ResearchMetricChip({ label, value, description, className }: ResearchMetricChipProps) {
  const ariaLabel = description ? `${label}: ${value}. ${description}` : `${label}: ${value}`;
  return (
    <span
      className={cn(chipClass, className)}
      title={description ?? label}
      aria-label={ariaLabel}
      tabIndex={0}
      role="group"
    >
      <span className="font-normal text-muted-foreground">{label}</span>
      <span aria-hidden>·</span>
      <span className="text-foreground">{value}</span>
    </span>
  );
}

export const RESEARCH_SIGNAL_METRIC_DESCRIPTIONS = {
  score: 'Antall poeng på innlegget i debatten på nett.',
  upvoteRatio: 'Andel oppstemmer (opp) blant alle stemmer.',
  comments: 'Antall kommentarer på innlegget.',
  crossposts: 'Antall kryssposteringer til andre forum.',
  contention: 'Kommentarer delt på poeng — høy verdi betyr mye diskusjon per poeng.',
  engagement: 'Engasjement = poeng + 2×kommentarer + 5×kryssposter.',
  growth24h: 'Endring i engasjement siste 24 timer.',
  seriousness: 'Seriøsitetsscore 0–100 basert på poeng, kommentarer per poeng og relevans.',
} as const;