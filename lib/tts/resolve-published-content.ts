import { getPublishedBlogPostBySlug } from '@/lib/blog/service';
import { readAiSummaryFromDb } from '@/lib/ai-summary/service';
import { publicSakSummaryLead } from '@/lib/ai-summary/sak-summary-fetch';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import {
  resolveSakTitleDisplay,
  resolveStortingetOfficialTitle,
} from '@/lib/sak/sak-title-display';
import { buildSpokenScript, markdownToSpokenPlainText, stripHtmlToPlainText } from '@/lib/tts/plain-text';

import type { TtsContentKind } from '@/lib/tts/types';

export type { TtsContentKind } from '@/lib/tts/types';

export type ResolvedTtsContent =
  | { ok: true; kind: TtsContentKind; id: string; title: string; plainText: string }
  | { ok: false; status: 404 | 503; error: string };

export async function resolvePublishedTtsContent(args: {
  kind: TtsContentKind;
  id: string;
}): Promise<ResolvedTtsContent> {
  const id = args.id.trim();
  if (!id) {
    return { ok: false, status: 404, error: 'Mangler innholds-ID' };
  }

  if (args.kind === 'blogg') {
    try {
      const post = await getPublishedBlogPostBySlug(id);
      if (!post) {
        return { ok: false, status: 404, error: 'Artikkelen finnes ikke eller er ikke publisert' };
      }
      const body = markdownToSpokenPlainText(post.body_md);
      const plainText = buildSpokenScript([post.title, post.excerpt, body]);
      return { ok: true, kind: 'blogg', id, title: post.title, plainText };
    } catch {
      return { ok: false, status: 503, error: 'Bloggen er midlertidig utilgjengelig' };
    }
  }

  const bundle = await getSakPageBundle(id).catch(() => null);
  if (!bundle) {
    return { ok: false, status: 404, error: 'Saken finnes ikke' };
  }

  const titleDisplay = resolveSakTitleDisplay({
    shortTitle: bundle.issueMeta?.shortTitle,
    officialTitle: resolveStortingetOfficialTitle({
      tittel: bundle.detail?.tittel,
      sakTitle: bundle.sak.title,
    }),
  });
  const title = titleDisplay.heading || titleDisplay.officialTitle || 'Stortingssak';

  const summaryRead = await readAiSummaryFromDb(id);
  const lead =
    summaryRead.status === 'ok' ? publicSakSummaryLead(summaryRead.summary) : null;

  const official =
    typeof bundle.detail?.kortvedtak === 'string'
      ? stripHtmlToPlainText(bundle.detail.kortvedtak)
      : typeof bundle.detail?.vedtakstekst === 'string'
        ? stripHtmlToPlainText(bundle.detail.vedtakstekst)
        : null;

  const plainText = buildSpokenScript([title, lead, official]);
  if (!plainText) {
    return { ok: false, status: 404, error: 'Ingen opplesningsbar tekst for denne saken ennå' };
  }

  return { ok: true, kind: 'sak', id, title, plainText };
}