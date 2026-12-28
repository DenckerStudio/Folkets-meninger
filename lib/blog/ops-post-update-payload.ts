import { parsePostUpdateEventReference } from '@/lib/blog/post-update-event-reference';
import { parseBlogPostUpdateSources, type BlogPostUpdateVoteVerification } from '@/lib/blog/post-update-validate';
import { BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS } from '@/lib/blog/post-update-constants';
import type { PostUpdateEventReference } from '@/lib/blog/post-update-event-reference';

export type CreateBlogPostUpdateInput = {
  slug: string;
  eventId: string;
  updateDate: string;
  bodyMarkdown: string;
  sources: Array<{ label: string; url: string }>;
  sourceCorpus: string;
  eventReference: PostUpdateEventReference;
  voteVerification?: BlogPostUpdateVoteVerification | null;
  missingCounterpart?: string | null;
  bothSidesCovered?: boolean | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const raw = record[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function parseVoteVerification(raw: unknown): BlogPostUpdateVoteVerification | null {
  if (!isRecord(raw)) return null;
  const position = readString(raw, 'position');
  if (position !== 'for' && position !== 'mot' && position !== 'blank') return null;
  const alt =
    raw.alternative_proposal_checked === true ||
    raw.alternativeProposalChecked === true;
  return { position, alternativeProposalChecked: alt };
}

export function parseCreateBlogPostUpdateBody(
  body: unknown,
): { ok: true; input: CreateBlogPostUpdateInput } | { ok: false; error: string } {
  if (!isRecord(body)) {
    return { ok: false, error: 'Body må være et JSON-objekt' };
  }

  const slug = readString(body, 'slug');
  const eventId = readString(body, 'event_id') || readString(body, 'eventId');
  const updateDate = readString(body, 'update_date') || readString(body, 'updateDate');
  const bodyMarkdown =
    readString(body, 'body_markdown') ||
    readString(body, 'bodyMarkdown') ||
    readString(body, 'paragraph_markdown');

  if (!slug) return { ok: false, error: 'slug er påkrevd' };
  if (!eventId) return { ok: false, error: 'event_id er påkrevd' };
  if (!updateDate) return { ok: false, error: 'update_date er påkrevd (ÅÅÅÅ-MM-DD)' };
  if (!bodyMarkdown) return { ok: false, error: 'body_markdown er påkrevd' };

  const sourcesParsed = parseBlogPostUpdateSources(body.sources);
  if (!sourcesParsed.ok) {
    return { ok: false, error: sourcesParsed.error };
  }

  const sourceCorpusRaw =
    readString(body, 'source_corpus') || readString(body, 'sourceCorpus');
  const sourceCorpus = sourceCorpusRaw.slice(0, BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS);

  const refRaw = body.event_reference ?? body.eventReference;
  const eventReferenceParsed = parsePostUpdateEventReference(refRaw);
  if (!eventReferenceParsed.ok) {
    return { ok: false, error: eventReferenceParsed.error };
  }

  const voteVerification = parseVoteVerification(
    body.vote_verification ?? body.voteVerification,
  );

  const missingCounterpart =
    readString(body, 'missing_counterpart') || readString(body, 'missingCounterpart') || null;

  const bothSidesCovered =
    body.both_sides_covered === true || body.bothSidesCovered === true;

  return {
    ok: true,
    input: {
      slug,
      eventId,
      updateDate,
      bodyMarkdown,
      sources: sourcesParsed.sources,
      sourceCorpus,
      eventReference: eventReferenceParsed.value,
      voteVerification,
      missingCounterpart,
      bothSidesCovered: bothSidesCovered ? true : null,
    },
  };
}

export function parsePublishedBlogPostsQueryBody(
  body: unknown,
): { ok: true; page: number; limit: number } | { ok: false; error: string } {
  if (!isRecord(body)) {
    return { ok: true, page: 1, limit: 50 };
  }
  const pageRaw = body.page;
  const limitRaw = body.limit;
  const page =
    typeof pageRaw === 'number' && Number.isFinite(pageRaw)
      ? Math.max(1, Math.floor(pageRaw))
      : 1;
  const limit =
    typeof limitRaw === 'number' && Number.isFinite(limitRaw)
      ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
      : 50;
  return { ok: true, page, limit };
}

export type OpsListPostUpdatesQuery = {
  postIds: string[];
  page: number;
  limit: number;
};

export function parseOpsListPostUpdatesBody(
  body: unknown,
): { ok: true; query: OpsListPostUpdatesQuery } | { ok: false; error: string } {
  if (!isRecord(body)) {
    return { ok: false, error: 'Body må være et JSON-objekt' };
  }
  const idsRaw = body.post_ids ?? body.postIds;
  if (!Array.isArray(idsRaw) || idsRaw.length === 0) {
    return { ok: false, error: 'post_ids er påkrevd (ikke-tom liste)' };
  }
  const postIds = idsRaw
    .filter((entry): entry is string | number => typeof entry === 'string' || typeof entry === 'number')
    .map((entry) => String(entry).trim())
    .filter(Boolean);
  if (postIds.length === 0) {
    return { ok: false, error: 'post_ids må inneholde minst én gyldig id' };
  }

  const pageRaw = body.page;
  const limitRaw = body.limit;
  const page =
    typeof pageRaw === 'number' && Number.isFinite(pageRaw)
      ? Math.max(1, Math.floor(pageRaw))
      : 1;
  const limit =
    typeof limitRaw === 'number' && Number.isFinite(limitRaw)
      ? Math.min(200, Math.max(1, Math.floor(limitRaw)))
      : 100;

  return { ok: true, query: { postIds, page, limit } };
}