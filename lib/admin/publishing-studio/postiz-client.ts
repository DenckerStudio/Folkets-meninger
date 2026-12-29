import {
  resolvePostizApiBase,
  resolvePostizAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';

const POSTIZ_TYPE_BY_CHANNEL: Record<PublishingSomeChannel, string> = {
  x: 'x',
  bluesky: 'bluesky',
  facebook: 'facebook',
  linkedin: 'linkedin',
};

function envIntegrationId(channel: PublishingSomeChannel): string | null {
  const key = `POSTIZ_INTEGRATION_ID_${channel.toUpperCase()}`;
  const value = process.env[key]?.trim();
  return value || null;
}

export type CreatePostizDraftInput = {
  channel: PublishingSomeChannel;
  content: string;
  /** Flere deler = tråd/svar-kjede i Postiz (første del brukes som fallback for content). */
  contentParts?: string[];
  publishAtUtc: string;
  type?: 'draft' | 'schedule';
};

export type BuildPostizCreatePostRequestBodyInput = CreatePostizDraftInput & {
  integrationId: string;
  type: 'draft' | 'schedule';
  contentParts?: string[];
};

/** Postiz krever kanalspesifikke settings — se docs.postiz.com/public-api/providers/* */
export function buildPostizIntegrationSettings(
  channel: PublishingSomeChannel,
): Record<string, unknown> {
  if (channel === 'x') {
    return {
      __type: 'x',
      who_can_reply_post: 'everyone',
      community: '',
      made_with_ai: false,
      paid_partnership: false,
    };
  }
  return { __type: POSTIZ_TYPE_BY_CHANNEL[channel] };
}

/** Ren payload-bygger — brukes av API og enhetstester. */
export function buildPostizCreatePostRequestBody(
  input: BuildPostizCreatePostRequestBodyInput,
): Record<string, unknown> {
  const parts =
    input.contentParts && input.contentParts.length > 0
      ? input.contentParts
      : [input.content];
  return {
    type: input.type,
    date: input.publishAtUtc,
    // Lenken er allerede kortet via Shlink i Publiseringsstudio før Postiz-kall.
    shortLink: false,
    tags: [] as unknown[],
    posts: [
      {
        integration: { id: input.integrationId },
        value: parts.map((content) => ({ content, image: [] as string[] })),
        settings: buildPostizIntegrationSettings(input.channel),
      },
    ],
  };
}

export type CreatePostizDraftResult =
  | { ok: true; postId: string; postizType: 'draft' | 'schedule' }
  | { ok: false; status: number; error: string };

export function isPostizPublishConfigured(): boolean {
  return Boolean(resolvePostizApiBase() && resolvePostizAuthHeader());
}

export function extractPostizCreatePostId(payload: unknown): string | null {
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const id = postizIdFromEntry(entry);
      if (id) return id;
    }
    return null;
  }
  return postizIdFromEntry(payload);
}

function postizIdFromEntry(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const record = entry as Record<string, unknown>;
  for (const key of ['postId', 'post_id', 'id']) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

export function describePostizResponseShape(payload: unknown): string {
  if (payload === null) return 'null';
  if (Array.isArray(payload)) return `array(len=${payload.length})`;
  if (typeof payload === 'object') {
    return `object(keys=${Object.keys(payload as Record<string, unknown>).join(',')})`;
  }
  return typeof payload;
}

function sanitizePostizErrorSnippet(text: string): string {
  return text.replace(/\b(api[_-]?key|authorization|bearer)\b/gi, '[redacted]').slice(0, 200);
}

export type PostizMutationResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

async function postizAuthorizedFetch(
  path: string,
  init: RequestInit,
): Promise<{ res: Response; rawText: string } | PostizMutationResult> {
  const base = resolvePostizApiBase();
  const auth = resolvePostizAuthHeader();
  if (!base || !auth) {
    return {
      ok: false,
      status: 503,
      error: 'Postiz er ikke konfigurert i miljøet (mangler API-URL eller nøkkel).',
    };
  }
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}${path}`, {
      ...init,
      headers: {
        Authorization: auth,
        Accept: 'application/json',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
    const rawText = await res.text().catch(() => '');
    return { res, rawText };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error: error instanceof Error ? error.message : 'Kunne ikke nå Postiz.',
    };
  }
}

export async function deletePostizPostFromStudio(postId: string): Promise<PostizMutationResult> {
  const trimmed = postId.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: 'Mangler Postiz-innlegg-id.' };
  }
  const fetched = await postizAuthorizedFetch(`/posts/${encodeURIComponent(trimmed)}`, {
    method: 'DELETE',
  });
  if ('ok' in fetched && fetched.ok === false) return fetched;
  const { res, rawText } = fetched as { res: Response; rawText: string };
  if (!res.ok) {
    return {
      ok: false,
      status: 502,
      error: `Postiz kunne ikke slette innlegget (HTTP ${res.status})${rawText ? `: ${sanitizePostizErrorSnippet(rawText)}` : ''}.`,
    };
  }
  return { ok: true };
}

export async function reschedulePostizPostFromStudio(
  postId: string,
  publishAtUtc: string,
): Promise<PostizMutationResult> {
  const trimmed = postId.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: 'Mangler Postiz-innlegg-id.' };
  }
  const fetched = await postizAuthorizedFetch(`/posts/${encodeURIComponent(trimmed)}/date`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: publishAtUtc, action: 'schedule' }),
  });
  if ('ok' in fetched && fetched.ok === false) return fetched;
  const { res, rawText } = fetched as { res: Response; rawText: string };
  if (!res.ok) {
    return {
      ok: false,
      status: 502,
      error: `Postiz kunne ikke flytte tidspunkt (HTTP ${res.status})${rawText ? `: ${sanitizePostizErrorSnippet(rawText)}` : ''}.`,
    };
  }
  return { ok: true };
}

export async function createPostizDraftFromStudio(
  input: CreatePostizDraftInput,
): Promise<CreatePostizDraftResult> {
  const base = resolvePostizApiBase();
  const auth = resolvePostizAuthHeader();
  const integrationId = envIntegrationId(input.channel);

  if (!base || !auth) {
    return {
      ok: false,
      status: 503,
      error: 'Postiz er ikke konfigurert i miljøet (mangler API-URL eller nøkkel).',
    };
  }
  if (!integrationId) {
    return {
      ok: false,
      status: 503,
      error: `Postiz-kanal mangler integrasjons-id (sett POSTIZ_INTEGRATION_ID_${input.channel.toUpperCase()}).`,
    };
  }

  const postizType = input.type ?? 'draft';
  const body = buildPostizCreatePostRequestBody({
    channel: input.channel,
    content: input.content,
    contentParts: input.contentParts,
    publishAtUtc: input.publishAtUtc,
    integrationId,
    type: postizType,
  });

  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/posts`, {
      method: 'POST',
      headers: {
        Authorization: auth,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const rawText = await res.text().catch(() => '');
    let parsed: unknown = null;
    if (rawText.trim()) {
      try {
        parsed = JSON.parse(rawText) as unknown;
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const detail =
        typeof parsed === 'object' && parsed && 'message' in parsed
          ? String((parsed as { message?: unknown }).message ?? '')
          : rawText;
      const snippet = sanitizePostizErrorSnippet(detail);
      console.error('[admin/publishing-studio] postiz create rejected', {
        channel: input.channel,
        httpStatus: res.status,
        responseShape: describePostizResponseShape(parsed),
      });
      return {
        ok: false,
        status: 502,
        error: `Postiz avviste forespørselen (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}.`,
      };
    }

    const postId = extractPostizCreatePostId(parsed);
    if (!postId) {
      console.error('[admin/publishing-studio] postiz create missing post id', {
        channel: input.channel,
        httpStatus: res.status,
        responseShape: describePostizResponseShape(parsed),
      });
      return {
        ok: false,
        status: 502,
        error:
          'Postiz svarte uten utkast-id. Sjekk at kanalinnstillingene er gyldige (X krever who_can_reply_post).',
      };
    }
    return { ok: true, postId, postizType };
  } catch (error) {
    console.error('[admin/publishing-studio] postiz create network error', {
      channel: input.channel,
      message: error instanceof Error ? error.message : 'unknown',
    });
    return { ok: false, status: 502, error: 'Kunne ikke nå Postiz akkurat nå.' };
  }
}