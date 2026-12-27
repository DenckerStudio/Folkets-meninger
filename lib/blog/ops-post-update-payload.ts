import {
  POST_UPDATE_EVENT_KINDS,
  POST_UPDATE_EXTERNAL_STRONG_LINKS,
  type PostUpdateEventBinding,
} from '@/lib/blog/post-update-event-match';
import { parseBlogPostUpdateSources } from '@/lib/blog/post-update-validate';
import { BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS } from '@/lib/blog/post-update-constants';

export type CreateBlogPostUpdateInput = {
  slug: string;
  eventId: string;
  updateDate: string;
  bodyMarkdown: string;
  sources: Array<{ label: string; url: string }>;
  sourceCorpus: string;
  eventBinding: PostUpdateEventBinding;
  missingCounterpart?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const raw = record[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function parseEventBinding(raw: unknown): PostUpdateEventBinding | null {
  if (!isRecord(raw)) return null;
  const kind = readString(raw, 'kind');
  if (!POST_UPDATE_EVENT_KINDS.includes(kind as PostUpdateEventBinding['kind'])) {
    return null;
  }

  const binding: PostUpdateEventBinding = {
    kind: kind as PostUpdateEventBinding['kind'],
    sakId: readString(raw, 'sak_id') || readString(raw, 'sakId') || null,
    horingId: readString(raw, 'horing_id') || readString(raw, 'horingId') || null,
    sourceEvent: readString(raw, 'source_event') || readString(raw, 'sourceEvent') || null,
    external: null,
  };

  const externalRaw = raw.external;
  if (isRecord(externalRaw)) {
    const strong =
      readString(externalRaw, 'strong_link') || readString(externalRaw, 'strongLink');
    if (!(POST_UPDATE_EXTERNAL_STRONG_LINKS as readonly string[]).includes(strong)) {
      return null;
    }
    const primary =
      readString(externalRaw, 'primary_source_url') ||
      readString(externalRaw, 'primarySourceUrl');
    if (!primary) return null;

    const docIdsRaw = externalRaw.document_ids_in_corpus ?? externalRaw.documentIdsInCorpus;
    const documentIdsInCorpus = Array.isArray(docIdsRaw)
      ? docIdsRaw
          .filter((entry): entry is string => typeof entry === 'string')
          .map((entry) => entry.trim())
          .filter(Boolean)
      : undefined;

    binding.external = {
      strongLink: strong as NonNullable<PostUpdateEventBinding['external']>['strongLink'],
      primarySourceUrl: primary,
      documentIdsInCorpus,
      anchoredSakId:
        readString(externalRaw, 'anchored_sak_id') || readString(externalRaw, 'anchoredSakId') || null,
      anchoredHoringId:
        readString(externalRaw, 'anchored_horing_id') ||
        readString(externalRaw, 'anchoredHoringId') ||
        null,
    };
  }

  return binding;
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

  const sourcesRaw = body.sources;
  const sourcesParsed = parseBlogPostUpdateSources(sourcesRaw);
  if (!sourcesParsed.ok) {
    return { ok: false, error: sourcesParsed.error };
  }

  const sourceCorpusRaw =
    readString(body, 'source_corpus') || readString(body, 'sourceCorpus');
  const sourceCorpus = sourceCorpusRaw.slice(0, BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS);

  const bindingRaw = body.event_binding ?? body.eventBinding;
  const eventBinding = parseEventBinding(bindingRaw);
  if (!eventBinding) {
    return { ok: false, error: 'event_binding er ugyldig eller mangler' };
  }

  const missingCounterpart =
    readString(body, 'missing_counterpart') || readString(body, 'missingCounterpart') || null;

  return {
    ok: true,
    input: {
      slug,
      eventId,
      updateDate,
      bodyMarkdown,
      sources: sourcesParsed.sources,
      sourceCorpus,
      eventBinding,
      missingCounterpart,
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