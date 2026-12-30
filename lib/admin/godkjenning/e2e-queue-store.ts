import type { AiSummaryReviewItem } from '@/lib/admin/ai-summary-review';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';
import type { IssueContentDraftAdminRow } from '@/lib/issue-content-drafts/admin-service';
import { e2eAboutPendingDrafts, e2eIssueContentDrafts } from '@/lib/admin/mobile-phase1/e2e-fixtures';
import { e2eResetBlogChannelDrafts } from '@/lib/admin/godkjenning/e2e-blog-channel-drafts';
import {
  e2eIsGodkjenningItemArchived,
  resetGodkjenningE2eArchiveStore,
} from '@/lib/admin/godkjenning/e2e-archive-store';
import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';

let summaryApproved = false;
let blogReviewState: 'utkast' | 'til_vurdering' | 'avvist' = 'utkast';
let blogContentFeedbackApproved = false;
const translationPublished = new Map<string, boolean>();
const translationDismissed = new Set<string>();
let issueDraftDismissed = false;
const issueDraftPublished = new Map<string, boolean>();
const omFmDiscardedIds = new Set<string>();
const omFmPublishedIds = new Set<string>();

const BASE_ITEMS: EditorialQueueItem[] = [
  {
    key: 'sammendrag:900001',
    contentType: 'sammendrag',
    contentId: '900001',
    title: 'E2E sammendrag: Klimapolitikk',
    ingress: 'Kort sammendrag for Playwright-test.',
    status: 'ny',
    statusLabel: 'Til vurdering',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 1,
    factReceiptReadiness: 'delvis',
    priority: 90,
    reviewHref: '/dashboard/admin/godkjenning?item=sammendrag%3A900001',
    hint: '900001',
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
    key: 'sak-utkast:e2e-sak-1',
    contentType: 'sak-utkast',
    contentId: 'e2e-sak-1',
    title: 'E2E sak med SEO-utkast',
    ingress: 'Kort SEO-tekst for E2E.',
    status: 'flagget',
    statusLabel: 'Flagget',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 75,
    reviewHref: '/dashboard/admin/godkjenning?item=sak-utkast%3Ae2e-sak-1',
    hint: 'Kvalitet',
  },
  {
    key: 'om-folkets-meninger:e2e-about-1',
    contentType: 'om-folkets-meninger',
    contentId: 'e2e-about-1',
    title: 'E2E Om FM-utkast',
    ingress: 'Kort utdrag for mobil test.',
    status: 'til_vurdering',
    statusLabel: 'Om FM',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 72,
    reviewHref: '/dashboard/admin/godkjenning?item=om-folkets-meninger%3Ae2e-about-1',
    hint: null,
  },
  {
    key: 'blogginnlegg:900002',
    contentType: 'blogginnlegg',
    contentId: '900002',
    title: 'E2E bloggutkast',
    ingress: 'Ingress for redigeringstest.',
    status: 'til_vurdering',
    statusLabel: 'Til vurdering',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 2,
    factReceiptReadiness: 'klar',
    priority: 70,
    reviewHref: '/dashboard/admin/godkjenning?item=blogginnlegg%3A900002',
    hint: null,
  },
];

export function e2eListGodkjenningQueueItems(): EditorialQueueItem[] {
  return BASE_ITEMS.map((item): EditorialQueueItem => {
    if (item.key === 'blogginnlegg:900002') {
      if (blogReviewState === 'avvist') {
        return { ...item, status: 'avvist', statusLabel: 'Avvist' };
      }
      if (blogReviewState === 'til_vurdering') {
        return { ...item, status: 'til_vurdering', statusLabel: 'Til vurdering' };
      }
    }
    return item;
  }).filter((item) => {
    if (e2eIsGodkjenningItemArchived(item.key)) return false;
    if (!editorialQueueItemNeedsOwnerApproval(item)) return false;
    if (item.key === 'sammendrag:900001' && summaryApproved) {
      return false;
    }
    if (item.key === 'oversettelse:e2e-issue-2:nn') {
      if (translationPublished.get('e2e-issue-2:nn') || translationDismissed.has('e2e-issue-2:nn')) {
        return false;
      }
    }
    if (item.key === 'sak-utkast:e2e-sak-1') {
      if (issueDraftDismissed || issueDraftPublished.get('e2e-sak-1')) {
        return false;
      }
    }
    if (item.key === 'om-folkets-meninger:e2e-about-1') {
      if (omFmDiscardedIds.has('e2e-about-1') || omFmPublishedIds.has('e2e-about-1')) {
        return false;
      }
    }
    return true;
  });
}

export function e2eApplyContentFeedback(input: {
  contentType: string;
  contentId: string;
  verdict: string;
}): { ok: true; regeneration?: boolean } | { ok: false; error: string; status: number } {
  if (input.contentType === 'blog_post' && input.contentId === '900002') {
    if (input.verdict === 'approve') {
      blogContentFeedbackApproved = true;
      return { ok: true, regeneration: false };
    }
    if (input.verdict === 'reject') {
      blogReviewState = 'avvist';
      return { ok: true, regeneration: false };
    }
    return { ok: false, error: 'Ugyldig dom.', status: 400 };
  }

  if (input.contentType !== 'ai_summary' || input.contentId !== '900001') {
    return { ok: false, error: 'Ukjent innhold i E2E.', status: 400 };
  }
  if (input.verdict === 'approve' || input.verdict === 'reject' || input.verdict === 'neutral') {
    summaryApproved = true;
    return { ok: true, regeneration: true };
  }
  return { ok: false, error: 'Ugyldig dom.', status: 400 };
}

export function e2ePatchGodkjenningReviewState(
  itemKey: string,
  reviewState: 'til_vurdering' | 'ny' | 'avvist',
): { ok: true } | { ok: false; error: string; status: number } {
  if (itemKey !== 'blogginnlegg:900002') {
    return { ok: false, error: 'Handlingen gjelder bare bloggutkast i E2E.', status: 400 };
  }
  if (reviewState === 'avvist') blogReviewState = 'avvist';
  else if (reviewState === 'til_vurdering') blogReviewState = 'til_vurdering';
  else blogReviewState = 'utkast';
  return { ok: true };
}

export function e2eLoadGodkjenningReviewDetail(itemKey: string): EditorialReviewDetail | null {
  if (itemKey === 'sak-utkast:e2e-sak-1') {
    const row = e2eListIssueContentDrafts()[0];
    if (!row) return null;
    return { kind: 'issue', issueId: row.issueId, row };
  }

  if (itemKey === 'om-folkets-meninger:e2e-about-1') {
    const about = e2eAboutPendingDrafts[0];
    return {
      kind: 'blog',
      contentType: 'om-folkets-meninger',
      draft: {
        id: about.id,
        slug: about.slug,
        title: about.title,
        excerpt: about.excerpt,
        bodyMarkdown: '## E2E Om FM\n\nBrødtekst i test.',
        sources: [],
        categorySlug: 'om-folkets-meninger',
        reviewState: about.review_state,
        createdAt: about.updated_at,
        updatedAt: about.updated_at,
        expiredAt: null,
        restoredAt: null,
        payloadAdminUrl: about.admin_url,
        isMilestone: about.is_milestone,
        factReceipt: null,
        argumentMap: null,
      },
      factReceiptRaw: null,
      factReceiptParsed: { kind: 'empty' },
      editEnabled: false,
    };
  }

  if (itemKey === 'blogginnlegg:900002') {
    const reviewState =
      blogReviewState === 'avvist' ? 'avvist' : blogReviewState === 'til_vurdering' ? 'til_vurdering' : 'ny';
    return {
      kind: 'blog',
      contentType: 'blogginnlegg',
      draft: {
        id: '900002',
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
        isMilestone: false,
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
    if (key === 'sammendrag:900001') {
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
  if (translationDismissed.has(mapKey)) {
    return { ok: false, error: 'Oversettelsen er avvist.', status: 404 };
  }
  translationPublished.set(mapKey, true);
  return { ok: true };
}

export function e2eDismissTranslation(
  issueId: string,
  lang: 'nn' | 'en',
): { ok: true; skipped?: true } | { ok: false; error: string; status: number } {
  const mapKey = `${issueId}:${lang}`;
  if (translationDismissed.has(mapKey)) {
    return { ok: true, skipped: true };
  }
  translationDismissed.add(mapKey);
  translationPublished.delete(mapKey);
  return { ok: true };
}

export function e2eListIssueContentDrafts(): IssueContentDraftAdminRow[] {
  if (issueDraftDismissed) return [];
  return e2eIssueContentDrafts.map((row) => ({
    ...row,
    published: issueDraftPublished.get(row.issueId) ?? row.published,
  }));
}

export function e2ePatchIssueContentDraft(input: {
  issueId: string;
  published?: boolean;
  action?: 'dismiss_queue';
}): { ok: true } | { ok: false; error: string; status: number } {
  if (input.action === 'dismiss_queue') {
    if (input.issueId !== 'e2e-sak-1') {
      return { ok: false, error: 'Fant ikke utkastet.', status: 404 };
    }
    issueDraftDismissed = true;
    return { ok: true };
  }
  if (typeof input.published !== 'boolean' || input.issueId !== 'e2e-sak-1') {
    return { ok: false, error: 'Ugyldig forespørsel', status: 400 };
  }
  issueDraftPublished.set(input.issueId, input.published);
  return { ok: true };
}

export function e2eAboutPendingDraftsFiltered() {
  return e2eAboutPendingDrafts.filter((row) => !omFmDiscardedIds.has(row.id));
}

export function e2ePatchAboutPending(input: {
  id: string;
  action: 'publish' | 'discard';
}): { ok: true } | { ok: false; error: string; status: number } {
  if (!e2eAboutPendingDrafts.some((row) => row.id === input.id)) {
    return { ok: false, error: 'Fant ikke utkastet.', status: 404 };
  }
  if (input.action === 'discard') {
    omFmDiscardedIds.add(input.id);
    omFmPublishedIds.delete(input.id);
  } else {
    omFmPublishedIds.add(input.id);
    omFmDiscardedIds.delete(input.id);
  }
  return { ok: true };
}

export function resetGodkjenningE2eStore(): void {
  summaryApproved = false;
  blogReviewState = 'til_vurdering';
  resetGodkjenningE2eArchiveStore();
  blogContentFeedbackApproved = false;
  e2eResetBlogChannelDrafts();
  translationPublished.clear();
  translationDismissed.clear();
  issueDraftDismissed = false;
  issueDraftPublished.clear();
  omFmDiscardedIds.clear();
  omFmPublishedIds.clear();
}

export function e2eListAiSummaries(): AiSummaryReviewItem[] {
  return [
    {
      issueId: '900001',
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
  const mapKey = 'e2e-issue-2:nn';
  if (translationDismissed.has(mapKey)) {
    return [];
  }
  return [
    {
      issueId: 'e2e-issue-2',
      issueTitle: 'E2E sak',
      lang: 'nn',
      title: 'E2E oversettelse',
      summary: 'Nynorsk maskinoversettelse.',
      machineTranslated: true,
      published: translationPublished.get(mapKey) === true,
      model: 'e2e',
      updatedAt: new Date().toISOString(),
    },
  ];
}