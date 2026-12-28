import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import { getCmsEditorKey, isCmsConfigured } from '@/lib/cms/payload-client';
import {
  listBlogDraftsForReview,
  listExpiredBlogDraftsForReview,
  type BlogDraftReviewItem,
} from '@/lib/admin/blog-review';
import { listDebateSummaryPackagesForAdmin } from '@/lib/admin/research/debate-summary-drafts';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import {
  parseEditorialQueueItemKey,
  type EditorialQueueContentType,
} from '@/lib/admin/redaksjonspult/types';
import { listIssueContentDraftsForAdminReview } from '@/lib/issue-content-drafts/admin-service';
import { e2eGetPollDraft } from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import { getFormbricksPollSuggestionById } from '@/lib/admin/formbricks/poll-suggestions.server';
import { getPollById } from '@/lib/polls/service';

export type EditorialBlogReviewDetail = {
  kind: 'blog';
  contentType: Extract<EditorialQueueContentType, 'blogginnlegg' | 'om-folkets-meninger'>;
  draft: BlogDraftReviewItem;
  factReceiptRaw: string | null;
  factReceiptParsed: ReturnType<typeof parseEditorialFactReceipt>;
  editEnabled: boolean;
};

export type EditorialDebateReviewDetail = {
  kind: 'debate';
  draftId: string;
  title: string | null;
  excerpt: string | null;
  bodyMarkdown: string | null;
  draftKind: string;
  topicLabel: string | null;
  sourceLabel: string;
};

export type EditorialIssueReviewDetail = {
  kind: 'issue';
  issueId: string;
  row: Awaited<ReturnType<typeof listIssueContentDraftsForAdminReview>>[number];
};

export type EditorialPollReviewDetail = {
  kind: 'poll';
  pollId: string;
  /** Avstemningsspørsmål (lagres i `polls.title`). */
  title: string;
  neutralSummary: string;
  headline: string | null;
  editableFormbricksDraft: boolean;
  issueId: string | null;
  sourceUrls: string[];
};

export type EditorialFormbricksPollSuggestionDetail = {
  kind: 'formbricksPollSuggestion';
  suggestionId: string;
  surveyName: string;
  suggestedTitle: string;
  suggestedQuestion: string;
  themeSummary: string;
  responseSampleCount: number;
};

export type EditorialReviewDetail =
  | EditorialBlogReviewDetail
  | EditorialDebateReviewDetail
  | EditorialIssueReviewDetail
  | EditorialPollReviewDetail
  | EditorialFormbricksPollSuggestionDetail;

const FORMBRICKS_QUEUE_PREFIX = 'formbricks:';

async function findBlogDraft(postId: string): Promise<BlogDraftReviewItem | null> {
  const [pending, expired] = await Promise.all([
    listBlogDraftsForReview(80, { includeAvvist: true }),
    listExpiredBlogDraftsForReview(40, { includeAvvist: true }),
  ]);
  return [...pending, ...expired].find((row) => row.id === postId) ?? null;
}

export async function loadEditorialReviewDetail(
  itemKey: string,
  options: { editEnabled?: boolean } = {},
): Promise<EditorialReviewDetail | null> {
  const parsedKey = parseEditorialQueueItemKey(itemKey);
  if (!parsedKey) return null;

  const { contentType, contentId } = parsedKey;

  if (contentType === 'blogginnlegg' || contentType === 'om-folkets-meninger') {
    let draft = await findBlogDraft(contentId);
    if (!draft && isCmsConfigured()) {
      const editorKey = getCmsEditorKey();
      const res = await payloadGetPostById(contentId, { draft: true, apiKey: editorKey });
      if (res.ok) {
        draft = {
          id: String(res.doc.id),
          slug: res.doc.slug,
          title: res.doc.title,
          excerpt: res.doc.excerpt,
          bodyMarkdown: res.doc.bodyMarkdown ?? '',
          sources: (res.doc.sources ?? [])
            .map((row) => {
              const label = typeof row.label === 'string' ? row.label.trim() : '';
              const url = typeof row.url === 'string' ? row.url.trim() : '';
              if (!label || !url) return null;
              return { label, url };
            })
            .filter((row): row is { label: string; url: string } => row !== null),
          reviewState: res.doc.review?.state ? String(res.doc.review.state) : null,
          factReceipt:
            typeof res.doc.review?.factReceipt === 'string' ? res.doc.review.factReceipt : null,
          createdAt: res.doc.createdAt ?? null,
          updatedAt: res.doc.updatedAt ?? null,
          expiredAt: res.doc.expiredAt ?? null,
          restoredAt: res.doc.restoredAt ?? null,
          payloadAdminUrl: null,
          categorySlug: null,
          argumentMap: null,
          isMilestone: isMilestoneBlogSourceEvent(
            typeof res.doc.sourceEvent === 'string' ? res.doc.sourceEvent.trim() : null,
          ),
        };
      }
    }
    if (!draft) return null;
    const factReceiptRaw = draft.factReceipt;
    return {
      kind: 'blog',
      contentType,
      draft,
      factReceiptRaw,
      factReceiptParsed: parseEditorialFactReceipt(factReceiptRaw),
      editEnabled: options.editEnabled ?? false,
    };
  }

  if (contentType === 'debattutkast') {
    const { packages } = await listDebateSummaryPackagesForAdmin();
    for (const pkg of packages) {
      const draft = pkg.drafts.find((row) => row.id === contentId);
      if (!draft) continue;
      return {
        kind: 'debate',
        draftId: draft.id,
        title: draft.title,
        excerpt: draft.excerpt,
        bodyMarkdown: draft.body_md,
        draftKind: draft.draft_kind,
        topicLabel: pkg.topic_title ?? pkg.signal_title ?? null,
        sourceLabel: draft.source_label,
      };
    }
    return null;
  }

  if (contentType === 'sak-utkast') {
    const rows = await listIssueContentDraftsForAdminReview();
    const row = rows.find((entry) => entry.issueId === contentId);
    if (!row) return null;
    return { kind: 'issue', issueId: contentId, row };
  }

  if (contentType === 'avstemningsutkast') {
    if (contentId.startsWith(FORMBRICKS_QUEUE_PREFIX)) {
      const suggestionId = contentId.slice(FORMBRICKS_QUEUE_PREFIX.length);
      const suggestion = await getFormbricksPollSuggestionById(suggestionId);
      if (!suggestion) return null;
      return {
        kind: 'formbricksPollSuggestion',
        suggestionId: suggestion.id,
        surveyName: suggestion.survey_name,
        suggestedTitle: suggestion.suggested_title,
        suggestedQuestion: suggestion.suggested_question,
        themeSummary: suggestion.theme_summary,
        responseSampleCount: suggestion.response_sample_count,
      };
    }

    if (isFormbricksE2eMode()) {
      const e2ePoll = e2eGetPollDraft(contentId);
      if (e2ePoll) {
        return {
          kind: 'poll',
          pollId: e2ePoll.id,
          title: e2ePoll.title,
          neutralSummary: e2ePoll.neutralSummary,
          headline: e2ePoll.headline,
          editableFormbricksDraft: true,
          issueId: null,
          sourceUrls: [],
        };
      }
    }

    const poll = await getPollById(contentId);
    if (!poll || poll.status !== 'draft') return null;
    if (poll.track !== 'stortinget' && poll.track !== 'citizen') return null;
    const meta = poll.generationMetadata;
    const headline =
      typeof meta?.formbricks_headline === 'string' ? meta.formbricks_headline.trim() : null;
    const editableFormbricksDraft =
      poll.track === 'citizen' && poll.status === 'draft' && meta?.origin === 'formbricks';
    return {
      kind: 'poll',
      pollId: poll.id,
      title: poll.title,
      neutralSummary: poll.neutralSummary ?? '',
      headline,
      editableFormbricksDraft,
      issueId: poll.stortingetIssueId ?? null,
      sourceUrls: (poll.sourceUrls ?? [])
        .map((entry) => entry.url?.trim())
        .filter((url): url is string => Boolean(url)),
    };
  }

  return null;
}