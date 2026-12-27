import type { AiSummaryReviewItem } from '@/lib/admin/ai-summary-review';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';

let summaryApproved = false;
let blogReviewState: 'utkast' | 'til_vurdering' | 'avvist' = 'utkast';
const translationPublished = new Map<string, boolean>();

const BASE_ITEMS: EditorialQueueItem[] = [
  {
    key: 'sammendrag:e2e-issue-1',
    contentType: 'sammendrag',
    contentId: 'e2e-issue-1',
    title: 'E2E sammendrag: Klimapolitikk',
    ingress: 'Kort sammendrag for Playwright-test.',
    status: 'ny',
    statusLabel: 'Til vurdering',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 1,
    factReceiptReadiness: 'delvis',
    priority: 90,
    reviewHref: '/dashboard/admin/godkjenning?item=sammendrag%3Ae2e-issue-1',
    hint: 'e2e-issue-1',
  },
  {
    key: 'oversettelse:e2e-issue-2:nn',
    contentType: 'oversettelse',
    contentId: 'e2e-issue-2:nn',
    title: 'E2E oversettelse',
    ingress: 'Nynorsk maskinoversettelse.',
    status: 'ny',
    statusLabel: 'Nynorsk',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 80,
    reviewHref: '/dashboard/admin/godkjenning?item=oversettelse%3Ae2e-issue-2%3Ann',
    hint: 'Maskinoversatt',
  },
  {
    key: 'blogginnlegg:e2e-blog-1',
    contentType: 'blogginnlegg',
    contentId: 'e2e-blog-1',
    title: 'E2E bloggutkast',
    ingress: 'Ingress for redigeringstest.',
    status: 'utkast',
    statusLabel: 'Utkast',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 2,
    factReceiptReadiness: 'klar',
    priority: 70,
    reviewHref: '/dashboard/admin/godkjenning?item=blogginnlegg%3Ae2e-blog-1',
    hint: null,
  },
];

export function e2eListGodkjenningQueueItems(): EditorialQueueItem[] {
  return BASE_ITEMS.map((item): EditorialQueueItem => {
    if (item.key === 'blogginnlegg:e2e-blog-1') {
      if (blogReviewState === 'avvist') {
        return { ...item, status: 'avvist', statusLabel: 'Avvist' };
      }
      if (blogReviewState === 'til_vurdering') {
        return { ...item, status: 'til_vurdering', statusLabel: 'Til vurdering' };
      }
    }
    return item;
  }).filter((item) => {
    if (item.key === 'sammendrag:e2e-issue-1' && summaryApproved) {
      return false;
    }
    if (item.key === 'oversettelse:e2e-issue-2:nn' && translationPublished.get('e2e-issue-2:nn')) {
      return false;
    }
    return true;
  });
}

export function e2eApplyContentFeedback(input: {
  contentType: string;
  contentId: string;
  verdict: string;
}): { ok: true } | { ok: false; error: string; status: number } {
  if (input.contentType !== 'ai_summary' || input.contentId !== 'e2e-issue-1') {
    return { ok: false, error: 'Ukjent innhold i E2E.', status: 400 };
  }
  if (input.verdict === 'approve' || input.verdict === 'reject' || input.verdict === 'neutral') {
    summaryApproved = true;
    return { ok: true };
  }
  return { ok: false, error: 'Ugyldig dom.', status: 400 };
}

export function e2ePatchGodkjenningReviewState(
  itemKey: string,
  reviewState: 'til_vurdering' | 'ny' | 'avvist',
): { ok: true } | { ok: false; error: string; status: number } {
  if (itemKey !== 'blogginnlegg:e2e-blog-1') {
    return { ok: false, error: 'Handlingen gjelder bare bloggutkast i E2E.', status: 400 };
  }
  if (reviewState === 'avvist') blogReviewState = 'avvist';
  else if (reviewState === 'til_vurdering') blogReviewState = 'til_vurdering';
  else blogReviewState = 'utkast';
  return { ok: true };
}

export function e2eLoadGodkjenningReviewDetail(itemKey: string): EditorialReviewDetail | null {
  if (itemKey === 'blogginnlegg:e2e-blog-1') {
    const reviewState =
      blogReviewState === 'avvist' ? 'avvist' : blogReviewState === 'til_vurdering' ? 'til_vurdering' : 'ny';
    return {
      kind: 'blog',
      contentType: 'blogginnlegg',
      draft: {
        id: 'e2e-blog-1',
        slug: 'e2e-bloggutkast',
        title: 'E2E bloggutkast',
        excerpt: 'Ingress for redigeringstest.',
        bodyMarkdown: '## Avsnitt\n\nBrødtekst som kan redigeres i test.',
        sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no' }],
        categorySlug: null,
        reviewState,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        expiredAt: null,
        restoredAt: null,
        payloadAdminUrl: null,
        factReceipt: null,
        argumentMap: null,
      },
      factReceiptRaw: null,
      factReceiptParsed: { kind: 'empty' },
      editEnabled: true,
    };
  }
  return null;
}

export function e2eRunGodkjenningBatchApprove(keys: string[]): { okCount: number; skippedCount: number } {
  let okCount = 0;
  let skippedCount = 0;
  for (const key of keys) {
    if (key === 'sammendrag:e2e-issue-1') {
      if (summaryApproved) skippedCount += 1;
      else {
        summaryApproved = true;
        okCount += 1;
      }
    } else if (key === 'oversettelse:e2e-issue-2:nn') {
      const mapKey = 'e2e-issue-2:nn';
      if (translationPublished.get(mapKey)) skippedCount += 1;
      else {
        translationPublished.set(mapKey, true);
        okCount += 1;
      }
    }
  }
  return { okCount, skippedCount };
}

export function e2ePublishTranslation(
  issueId: string,
  lang: 'nn' | 'en',
): { ok: true; skipped?: true } | { ok: false; error: string; status: number } {
  const mapKey = `${issueId}:${lang}`;
  if (translationPublished.get(mapKey)) {
    return { ok: true, skipped: true };
  }
  translationPublished.set(mapKey, true);
  return { ok: true };
}

export function resetGodkjenningE2eStore(): void {
  summaryApproved = false;
  blogReviewState = 'utkast';
  translationPublished.clear();
}

export function e2eListAiSummaries(): AiSummaryReviewItem[] {
  return [
    {
      issueId: 'e2e-issue-1',
      title: 'E2E sammendrag: Klimapolitikk',
      narrative: 'Kort sammendrag for Playwright-test.',
      updatedAt: new Date().toISOString(),
      labels: [],
      sources: [{ title: 'Stortinget', url: 'https://www.stortinget.no' }],
      reviewMark: summaryApproved ? 'approve' : null,
      reviewLookupOk: true,
    },
  ];
}

export function e2eListTranslations(): IssueTranslationAdminRow[] {
  return [
    {
      issueId: 'e2e-issue-2',
      issueTitle: 'E2E sak',
      lang: 'nn',
      title: 'E2E oversettelse',
      summary: 'Nynorsk maskinoversettelse.',
      machineTranslated: true,
      published: translationPublished.get('e2e-issue-2:nn') === true,
      model: 'e2e',
      updatedAt: new Date().toISOString(),
    },
  ];
}