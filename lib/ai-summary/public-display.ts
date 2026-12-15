import { stripModelNamesFromPublicDisplayText } from '@/lib/ai/public-display-text';
import type { AiSummary } from '@/lib/ai-summary/types';
import { isAiSummaryV2 } from '@/lib/ai-summary/types';

type PublicDisplayOptions = { isAdmin?: boolean };

function field(text: string | null | undefined, options?: PublicDisplayOptions): string {
  return stripModelNamesFromPublicDisplayText(text, options);
}

/** Rens modellnavn fra alle brukervendte sammendragsfelt. */
export function sanitizeAiSummaryForPublicDisplay(
  summary: AiSummary | null | undefined,
  options?: PublicDisplayOptions,
): AiSummary | null {
  if (!summary) return null;
  if (isAiSummaryV2(summary)) {
    return {
      ...summary,
      narrative: field(summary.narrative, options),
      who_affected: field(summary.who_affected, options),
      how_affected: field(summary.how_affected, options),
      kostnad: field(summary.kostnad, options),
      forslag: summary.forslag.map((item) => field(item, options)),
      labels: summary.labels.map((item) => field(item, options)),
      topic_cards: summary.topic_cards.map((card) => ({
        ...card,
        title: field(card.title, options),
        body: field(card.body, options),
      })),
    };
  }
  return {
    ...summary,
    hva: field(summary.hva, options),
    hvem: field(summary.hvem, options),
    kostnad: field(summary.kostnad, options),
  };
}