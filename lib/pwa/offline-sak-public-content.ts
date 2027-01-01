import { sanitizeAiSummaryForPublicDisplay } from '@/lib/ai-summary/public-display';
import { sakSummaryReadyFromStored } from '@/lib/ai-summary/sak-summary-fetch';
import { cleanForslagForDisplay } from '@/lib/ai-summary/forslag';
import type { AiSummary } from '@/lib/ai-summary/types';
import { isDisplayableAiSummaryKostnad } from '@/lib/ai-summary/display-kostnad';
import { stripHtmlToPlainText } from '@/lib/tts/plain-text';

export const OFFLINE_SAK_MAX_CONTENT_CHARS = 48_000;

export type OfflineSakPayload = {
  id: string;
  title: string;
  content: string;
};

export function buildOfflineSakPublicContent(args: {
  summary: AiSummary | null;
  kortvedtak?: string | null;
  henvisning?: string | null;
}): string {
  const sections: string[] = [];

  const henvisning = args.henvisning?.trim();
  if (henvisning) {
    sections.push(henvisning);
  }

  const ready = sakSummaryReadyFromStored(sanitizeAiSummaryForPublicDisplay(args.summary));
  if (ready) {
    const narrative = ready.version === 2 ? ready.narrative.trim() : ready.hva.trim();
    if (narrative) sections.push(narrative);

    if (ready.version === 2) {
      const forslag = cleanForslagForDisplay(ready.forslag);
      if (forslag.length > 0) {
        sections.push(`Forslaget:\n${forslag.map((item, index) => `${index + 1}. ${item}`).join('\n')}`);
      }
      if (ready.who_affected.trim()) {
        sections.push(`Hvem berøres? ${ready.who_affected.trim()}`);
      }
      if (ready.how_affected.trim()) {
        sections.push(`Hvordan? ${ready.how_affected.trim()}`);
      }
      const kostnadV2 = ready.kostnad ?? '';
      if (isDisplayableAiSummaryKostnad(kostnadV2) && kostnadV2.trim()) {
        sections.push(`Økonomi: ${kostnadV2.trim()}`);
      }
    } else if (ready.hvem.trim()) {
      sections.push(`Hvem berøres? ${ready.hvem.trim()}`);
      const kostnadV1 = ready.kostnad ?? '';
      if (isDisplayableAiSummaryKostnad(kostnadV1) && kostnadV1.trim()) {
        sections.push(`Økonomi: ${kostnadV1.trim()}`);
      }
    }
  }

  const vedtakSource = args.kortvedtak?.trim();
  if (vedtakSource) {
    const vedtak = stripHtmlToPlainText(vedtakSource);
    if (vedtak) {
      sections.push(`Vedtak: ${vedtak}`);
    }
  }

  const joined = sections.join('\n\n').trim();
  if (joined.length <= OFFLINE_SAK_MAX_CONTENT_CHARS) return joined;
  return `${joined.slice(0, OFFLINE_SAK_MAX_CONTENT_CHARS).trim()}…`;
}

export function buildOfflineSakPayload(args: {
  id: string;
  title: string;
  summary: AiSummary | null;
  kortvedtak?: string | null;
  henvisning?: string | null;
}): OfflineSakPayload | null {
  const id = args.id.trim();
  const title = args.title.trim();
  if (!id || !title) return null;

  const content = buildOfflineSakPublicContent({
    summary: args.summary,
    kortvedtak: args.kortvedtak,
    henvisning: args.henvisning,
  });
  if (!content) return null;

  return { id, title, content };
}