import type { AiSummaryReviewItem } from '@/lib/admin/ai-summary-review';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';

let summaryApproved = false;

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
  return BASE_ITEMS.map((item) => {
    if (item.key === 'sammendrag:e2e-issue-1' && summaryApproved) {
      return {
        ...item,
        statusLabel: 'Godkjent',
        status: 'til_vurdering',
      };
    }
    return item;
  });
}

export function e2eLoadGodkjenningReviewDetail(itemKey: string): EditorialReviewDetail | null {
  if (itemKey === 'blogginnlegg:e2e-blog-1') {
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
        reviewState: 'ny',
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
      else summaryApproved = true;
      okCount += 1;
    } else if (key.startsWith('oversettelse:')) {
      okCount += 1;
    }
  }
  return { okCount, skippedCount };
}

export function resetGodkjenningE2eStore(): void {
  summaryApproved = false;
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
      published: false,
      model: 'e2e',
      updatedAt: new Date().toISOString(),
    },
  ];
}