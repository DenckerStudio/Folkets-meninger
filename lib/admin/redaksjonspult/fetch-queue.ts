import { listAiSummariesForReview } from '@/lib/admin/ai-summary-review';
import { aboutBlogCategoryMatches, adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { siteFeedbackHasSuggestion } from '@/lib/admin/site-feedback/suggestion-display';
import { listSiteFeedbackForAdmin } from '@/lib/admin/site-feedback/service';
import { listWakeupReportDraftsForAdmin } from '@/lib/admin/wakeup-reports/service';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';
import {
  listBlogDraftsForReview,
  listExpiredBlogDraftsForQueue,
  type BlogDraftReviewItem,
} from '@/lib/admin/blog-review';
import { formatBlogReviewState } from '@/lib/admin/blog-review-labels';
import { listDebateSummaryPackagesForAdmin } from '@/lib/admin/research/debate-summary-drafts';
import {
  editorialFactReceiptReadinessFromInternal,
  factReceiptReadinessFromParsed,
  parseEditorialFactReceipt,
} from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { editorialQueuePriorityScore } from '@/lib/admin/redaksjonspult/priority';
import {
  editorialQueueItemKey,
  type EditorialQueueContentType,
  type EditorialQueueItem,
  type EditorialQueueStatus,
} from '@/lib/admin/redaksjonspult/types';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { listIssueContentDraftsForAdminReview } from '@/lib/issue-content-drafts/admin-service';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { e2eListPollDrafts } from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { listPendingFormbricksPollSuggestions } from '@/lib/admin/formbricks/list-pending-formbricks-poll-suggestions';
import { mapPollRow } from '@/lib/polls/service';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { SOME_CHANNEL_LABELS } from '@/lib/admin/publishing-studio/channels';
import {
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
} from '@/lib/admin/publishing-studio/service';
import {
  publishingNewsletterDraftInGodkjenningQueue,
  publishingSomeDraftInGodkjenningQueue,
} from '@/lib/admin/publishing-studio/workflow-patch';

function reviewHref(key: string): string {
  return godkjenningHref('alle', { item: key });
}

function laterIso(...candidates: Array<string | null | undefined>): string {
  let bestMs = Number.NaN;
  let bestIso = new Date().toISOString();
  for (const iso of candidates) {
    const ms = Date.parse(iso ?? '');
    if (!Number.isFinite(ms)) continue;
    if (!Number.isFinite(bestMs) || ms > bestMs) {
      bestMs = ms;
      bestIso = iso!;
    }
  }
  return bestIso;
}

function blogStatus(row: BlogDraftReviewItem, expired: boolean): EditorialQueueStatus {
  if (expired) return 'utløpt';
  if (row.reviewState === 'avvist') return 'avvist';
  if (row.reviewState === 'til_vurdering') return 'til_vurdering';
  if (row.reviewState === 'ny') return 'ny';
  return 'utkast';
}

function mapBlogRow(
  row: BlogDraftReviewItem,
  contentType: EditorialQueueContentType,
  expired: boolean,
): EditorialQueueItem {
  const parsedReceipt = parseEditorialFactReceipt(row.factReceipt);
  const updatedAt = row.updatedAt ?? row.createdAt ?? new Date().toISOString();
  const status = blogStatus(row, expired);
  const key = editorialQueueItemKey(contentType, row.id);
  return {
    key,
    contentType,
    contentId: row.id,
    title: row.title,
    ingress: row.excerpt?.trim() || null,
    status,
    statusLabel: expired ? 'Utløpt' : formatBlogReviewState(row.reviewState) ?? 'Utkast',
    updatedAt,
    calendarAt: updatedAt,
    sourceCount: row.sources.length,
    factReceiptReadiness: factReceiptReadinessFromParsed(parsedReceipt, row.sources.length),
    priority: editorialQueuePriorityScore({ status, updatedAt, expired }),
    reviewHref: reviewHref(key),
    hint: expired && row.expiredAt ? `Utløpt ${row.expiredAt}` : null,
    canRestoreExpiredBlog: expired && (row.reviewState === 'ny' || row.reviewState === 'til_vurdering'),
  };
}

function debateDraftTitle(title: string | null, kind: string): string {
  if (title?.trim()) return title.trim();
  switch (kind) {
    case 'blog':
      return 'Debatt — bloggutkast';
    case 'folkets_mening_for':
      return 'Debatt — folkets mening (for)';
    case 'folkets_mening_imot':
      return 'Debatt — folkets mening (mot)';
    case 'folkets_mening':
      return 'Debatt — folkets mening';
    case 'sak_kobling':
      return 'Debatt — sakskobling';
    default:
      return 'Debattutkast';
  }
}

async function listPollDraftsForQueue(limit = 40, report?: (issue: EditorialQueueReadIssue) => void) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    report?.({ types: ['avstemningsutkast'], reason: 'unavailable' });
    return [];
  }
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('polls')
    .select(
      'id, track, status, title, neutral_summary, stortinget_issue_id, source_urls, updated_at, created_at',
    )
    .in('track', ['stortinget', 'citizen'])
    .eq('status', 'draft')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) {
    logPostgrestError('[redaksjonspult] poll drafts', error);
    report?.({ types: ['avstemningsutkast'], reason: 'unavailable' });
    return [];
  }

  if ((data?.length ?? 0) >= limit) report?.({ types: ['avstemningsutkast'], reason: 'capped' });
  return (data ?? []).map((row) => mapPollRow(row as Parameters<typeof mapPollRow>[0]));
}

/** Optional diagnostics for aggregate readers. Does not change queue membership or actions. */
export type EditorialQueueReadIssue = {
  types: readonly EditorialQueueContentType[];
  reason: 'unavailable' | 'capped' | 'unverified';
};

export type FetchEditorialQueueOptions = {
  includeExpiredBlog?: boolean;
  includeAvvistBlog?: boolean;
  /** Blogg/om-FM: nye eller innsendte utkast, ikke avvist. */
  approvalQueueOnly?: boolean;
  onReadIssue?: (issue: EditorialQueueReadIssue) => void;
};

export async function fetchEditorialQueueItems(
  options: FetchEditorialQueueOptions = {},
): Promise<EditorialQueueItem[]> {
  const includeExpiredBlog = options.includeExpiredBlog ?? false;
  const includeAvvist = options.includeAvvistBlog ?? false;
  const approvalQueueOnly = options.approvalQueueOnly ?? false;
  const strictReads = options.onReadIssue ? { throwOnReadError: true } : undefined;
  const report = (types: readonly EditorialQueueContentType[], reason: EditorialQueueReadIssue['reason']) =>
    options.onReadIssue?.({ types, reason });
  const fallback = <T>(types: readonly EditorialQueueContentType[], value: T) => () => {
    report(types, 'unavailable');
    return value;
  };

  const [blogPending, blogExpired, debate, issues, formbricksSuggestions] = await Promise.all([
    listBlogDraftsForReview(60, { includeAvvist, approvalQueueOnly, ...(options.onReadIssue ? {requireVerifiedRead:true} : {}) }).catch(
      fallback(['blogginnlegg', 'om-folkets-meninger'], [] as BlogDraftReviewItem[]),
    ),
    includeExpiredBlog && isCmsConfigured()
      ? listExpiredBlogDraftsForQueue({ includeAvvist })
      : Promise.resolve([] as BlogDraftReviewItem[]),
    listDebateSummaryPackagesForAdmin(strictReads).catch(fallback(['debattutkast'], { packages: [], tableMissing: true })),
    listIssueContentDraftsForAdminReview().catch(fallback(['sak-utkast'], [])),
    strictReads ? listPendingFormbricksPollSuggestions(40, strictReads).catch(fallback(['avstemningsutkast'], [])) : listPendingFormbricksPollSuggestions(),
  ]);

  if (!isCmsConfigured()) report(['blogginnlegg', 'om-folkets-meninger'], 'unavailable');
  if (blogPending.length >= 60) report(['blogginnlegg', 'om-folkets-meninger'], 'capped');
  if (debate.tableMissing) report(['debattutkast'], 'unavailable');
  if (debate.packages.length >= 80) report(['debattutkast'], 'capped');
  if (formbricksSuggestions.length >= 40) report(['avstemningsutkast'], 'capped');

  const items: EditorialQueueItem[] = [];

  for (const row of blogPending) {
    const isAbout = aboutBlogCategoryMatches(row.categorySlug);
    items.push(
      mapBlogRow(row, isAbout ? 'om-folkets-meninger' : 'blogginnlegg', false),
    );
  }

  for (const row of blogExpired) {
    const isAbout = aboutBlogCategoryMatches(row.categorySlug);
    const type: EditorialQueueContentType = isAbout ? 'om-folkets-meninger' : 'blogginnlegg';
    items.push(mapBlogRow(row, type, true));
  }

  for (const pkg of debate.packages) {
    for (const draft of pkg.drafts) {
      if (draft.review_status !== 'draft') continue;
      const updatedAt = draft.updated_at;
      const status: EditorialQueueStatus = 'utkast';
      const sourceCount = draft.source_label?.trim() ? 1 : 0;
      const parsedReceipt = parseEditorialFactReceipt(null);
      const key = editorialQueueItemKey('debattutkast', draft.id);
      items.push({
        key,
        contentType: 'debattutkast',
        contentId: draft.id,
        title: debateDraftTitle(draft.title, draft.draft_kind),
        ingress: draft.excerpt,
        status,
        statusLabel: 'Utkast',
        updatedAt,
        calendarAt: updatedAt,
        sourceCount,
        factReceiptReadiness: factReceiptReadinessFromParsed(parsedReceipt, sourceCount),
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: pkg.topic_title ?? pkg.signal_title ?? null,
      });
    }
  }

  for (const row of issues) {
    if (row.published) continue;
    const updatedAt = row.updatedAt ?? new Date().toISOString();
    const status: EditorialQueueStatus = 'flagget';
    const key = editorialQueueItemKey('sak-utkast', row.issueId);
    items.push({
      key,
      contentType: 'sak-utkast',
      contentId: row.issueId,
      title: row.issueTitle ?? row.issueId,
      ingress: row.seoDescription,
      status,
      statusLabel: 'Flagget',
      updatedAt,
      calendarAt: updatedAt,
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: editorialQueuePriorityScore({ status, updatedAt }),
      reviewHref: reviewHref(key),
      hint: row.qualityFlag ? 'Kvalitet' : row.neutralityFlag ? 'Nøytralitet' : null,
    });
  }

  for (const suggestion of formbricksSuggestions) {
    const updatedAt = suggestion.created_at ?? new Date().toISOString();
    const status: EditorialQueueStatus = 'til_vurdering';
    const key = editorialQueueItemKey('avstemningsutkast', `formbricks:${suggestion.id}`);
    items.push({
      key,
      contentType: 'avstemningsutkast',
      contentId: `formbricks:${suggestion.id}`,
      title: suggestion.suggested_title?.trim() || 'Formbricks-avstemning',
      ingress: suggestion.theme_summary?.trim() || null,
      status,
      statusLabel: 'Formbricks-forslag',
      updatedAt,
      calendarAt: updatedAt,
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: editorialQueuePriorityScore({ status, updatedAt }),
      reviewHref: reviewHref(key),
      hint: suggestion.survey_name ? `Formbricks: ${suggestion.survey_name}` : 'Formbricks',
    });
  }

  if (isFormbricksE2eMode()) {
    for (const poll of e2eListPollDrafts()) {
      const updatedAt = poll.updatedAt;
      const status: EditorialQueueStatus = 'utkast';
      const key = editorialQueueItemKey('avstemningsutkast', poll.id);
      items.push({
        key,
        contentType: 'avstemningsutkast',
        contentId: poll.id,
        title: poll.title,
        ingress: poll.neutralSummary,
        status,
        statusLabel: 'Utkast',
        updatedAt,
        calendarAt: updatedAt,
        sourceCount: 0,
        factReceiptReadiness: 'mangler',
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: 'Formbricks (godkjent utkast)',
      });
    }
  }

  const [summaries, translations, wakeupList, innspillPage, someStudio, newsletterStudio] =
    await Promise.all([
    listAiSummariesForReview(120).catch(fallback(['sammendrag'], [])),
    listIssueTranslationsForAdmin().catch(fallback(['oversettelse'], [])),
    listWakeupReportDraftsForAdmin(strictReads).catch(fallback(['vekkerklokke-rapport'], { rows: [], tableMissing: true })),
    listSiteFeedbackForAdmin({ page: 1, pageSize: 80, status: 'ny' }).catch(fallback(['innspill-forslag'], { items: [], total: 0, page: 1, pageSize: 80 })),
    listSomeDraftsForAdmin(strictReads).catch(fallback(['some-utkast'], { drafts: [], tableMissing: true })),
    listNewsletterDraftsForAdmin(strictReads).catch(fallback(['nyhetsbrev-utkast'], { drafts: [], tableMissing: true })),
  ]);

  // The summary reader itself clamps to 100, even though this call requests 120.
  if (summaries.length >= 100) report(['sammendrag'], 'capped');
  if (summaries.some(row => !row.reviewLookupOk)) report(['sammendrag'], 'unverified');
  if (translations.length >= 200) report(['oversettelse'], 'capped');
  if (wakeupList.tableMissing) report(['vekkerklokke-rapport'], 'unavailable');
  if (wakeupList.rows.length >= 100) report(['vekkerklokke-rapport'], 'capped');
  if (innspillPage.items.length < innspillPage.total || innspillPage.items.length >= 80) report(['innspill-forslag'], 'capped');
  if (someStudio.tableMissing) report(['some-utkast'], 'unavailable');
  if (someStudio.drafts.length >= 100) report(['some-utkast'], 'capped');
  if (newsletterStudio.tableMissing) report(['nyhetsbrev-utkast'], 'unavailable');
  if (newsletterStudio.drafts.length >= 50) report(['nyhetsbrev-utkast'], 'capped');

  for (const summary of summaries) {
    if (summary.reviewLookupOk && summary.reviewMark != null) {
      continue;
    }
    const updatedAt = summary.updatedAt ?? new Date().toISOString();
    const status: EditorialQueueStatus = 'ny';
    const key = editorialQueueItemKey('sammendrag', summary.issueId);
    items.push({
      key,
      contentType: 'sammendrag',
      contentId: summary.issueId,
      title: summary.title,
      ingress: summary.narrative.trim().slice(0, 240) || null,
      status,
      statusLabel: 'Til vurdering',
      updatedAt,
      calendarAt: updatedAt,
      sourceCount: summary.sources.length,
      factReceiptReadiness: summary.sources.length > 0 ? 'delvis' : 'mangler',
      priority: editorialQueuePriorityScore({ status, updatedAt }),
      reviewHref: reviewHref(key),
      hint: summary.issueId,
    });
  }

  for (const row of translations) {
    if (row.published) continue;
    const updatedAt = row.updatedAt ?? new Date().toISOString();
    const status: EditorialQueueStatus = 'ny';
    const contentId = `${row.issueId}:${row.lang}`;
    const key = editorialQueueItemKey('oversettelse', contentId);
    items.push({
      key,
      contentType: 'oversettelse',
      contentId,
      title: row.title?.trim() || row.issueTitle?.trim() || row.issueId,
      ingress: row.summary?.trim().slice(0, 240) || null,
      status,
      statusLabel: row.lang === 'nn' ? 'Nynorsk' : 'Engelsk',
      updatedAt,
      calendarAt: updatedAt,
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: editorialQueuePriorityScore({ status, updatedAt }),
      reviewHref: reviewHref(key),
      hint: row.machineTranslated ? 'Maskinoversatt' : null,
    });
  }

  if (!wakeupList.tableMissing) {
    for (const row of wakeupList.rows) {
      const updatedAt = row.updatedAt;
      const status: EditorialQueueStatus = 'utkast';
      const key = editorialQueueItemKey('vekkerklokke-rapport', row.id);
      items.push({
        key,
        contentType: 'vekkerklokke-rapport',
        contentId: row.id,
        title: row.tema,
        ingress: row.standpunkt?.trim().slice(0, 240) || null,
        status,
        statusLabel: 'Rapportutkast',
        updatedAt,
        calendarAt: updatedAt,
        sourceCount: 0,
        factReceiptReadiness: 'mangler',
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: row.etikett ?? 'Vekkerklokke',
      });
    }
  }

  for (const row of innspillPage.items) {
    if (!siteFeedbackHasSuggestion(row)) continue;
    const updatedAt = row.created_at ?? new Date().toISOString();
    const status: EditorialQueueStatus = 'ny';
    const key = editorialQueueItemKey('innspill-forslag', row.id);
    items.push({
      key,
      contentType: 'innspill-forslag',
      contentId: row.id,
      title: row.message.trim().slice(0, 120) || 'Innspill-forslag',
      ingress: row.message.trim().length > 120 ? row.message.trim().slice(120, 360) : null,
      status,
      statusLabel: 'Forslag',
      updatedAt,
      calendarAt: updatedAt,
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: editorialQueuePriorityScore({ status, updatedAt }),
      reviewHref: reviewHref(key),
      hint: row.suggested_category ?? null,
    });
  }

  if (!someStudio.tableMissing) {
    for (const draft of someStudio.drafts) {
      if (!publishingSomeDraftInGodkjenningQueue(draft)) continue;
      const updatedAt = laterIso(draft.createdAt, draft.updatedAt);
      const status: EditorialQueueStatus = 'til_vurdering';
      const key = editorialQueueItemKey('some-utkast', draft.id);
      items.push({
        key,
        contentType: 'some-utkast',
        contentId: draft.id,
        title: draft.relatedTitle?.trim() || draft.bodyText.trim().slice(0, 120) || 'SoMe-utkast',
        ingress: draft.bodyText.trim().slice(0, 240) || null,
        status,
        statusLabel: 'Til godkjenning',
        updatedAt,
        sourceUpdatedAt: draft.updatedAt,
        calendarAt: draft.scheduledAt ?? updatedAt,
        sourceCount: 0,
        factReceiptReadiness: editorialFactReceiptReadinessFromInternal(
          draft.internalFactReceipt,
          0,
        ),
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: SOME_CHANNEL_LABELS[draft.channel] ?? draft.channel,
      });
    }
  }

  if (!newsletterStudio.tableMissing) {
    for (const draft of newsletterStudio.drafts) {
      if (!publishingNewsletterDraftInGodkjenningQueue(draft)) continue;
      const updatedAt = laterIso(draft.createdAt, draft.updatedAt);
      const status: EditorialQueueStatus = 'til_vurdering';
      const key = editorialQueueItemKey('nyhetsbrev-utkast', draft.id);
      const newsletterFactParsed = parseEditorialFactReceipt(
        Object.keys(draft.internalFactReceipt).length > 0
          ? JSON.stringify(draft.internalFactReceipt)
          : null,
      );
      items.push({
        key,
        contentType: 'nyhetsbrev-utkast',
        contentId: draft.id,
        title: draft.subject.trim() || draft.draftName.trim() || 'Nyhetsbrev-utkast',
        ingress: draft.preheader.trim() || draft.introText.trim().slice(0, 240) || null,
        status,
        statusLabel: 'Til godkjenning',
        updatedAt,
        sourceUpdatedAt: draft.updatedAt,
        calendarAt: draft.scheduledAt ?? updatedAt,
        sourceCount: draft.items.length,
        factReceiptReadiness: factReceiptReadinessFromParsed(
          newsletterFactParsed,
          draft.items.length,
        ),
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: `${draft.items.length} element(er)`,
      });
    }
  }

  const pollDrafts = await listPollDraftsForQueue(40, options.onReadIssue);
  for (const poll of pollDrafts) {
    const updatedAt = laterIso(poll.createdAt, poll.updatedAt);
      const status: EditorialQueueStatus = 'utkast';
      const sourceCount = (poll.sourceUrls ?? []).filter(
        (entry) => typeof entry.url === 'string' && entry.url.trim().length > 0,
      ).length;
      const key = editorialQueueItemKey('avstemningsutkast', poll.id);
      items.push({
        key,
        contentType: 'avstemningsutkast',
        contentId: poll.id,
        title: poll.title?.trim() || 'Avstemningsutkast',
        ingress: poll.neutralSummary?.trim() || null,
        status,
        statusLabel: 'Utkast',
        updatedAt,
        calendarAt: updatedAt,
        sourceCount,
        factReceiptReadiness: sourceCount > 0 ? 'delvis' : 'mangler',
        priority: editorialQueuePriorityScore({ status, updatedAt }),
        reviewHref: reviewHref(key),
        hint: poll.stortingetIssueId
          ? `Sak ${poll.stortingetIssueId}`
          : poll.track === 'citizen'
            ? 'Formbricks (godkjent utkast)'
            : null,
      });
  }

  return items;
}

export function redaksjonspultHubHref(): string {
  return adminHubRoutes.godkjenning;
}