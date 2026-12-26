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
  publishAtUtc: string;
  type?: 'draft' | 'schedule';
};

export type BuildPostizCreatePostRequestBodyInput = CreatePostizDraftInput & {
  integrationId: string;
  type: 'draft' | 'schedule';
};

/** Ren payload-bygger — brukes av API og enhetstester. */
export function buildPostizCreatePostRequestBody(
  input: BuildPostizCreatePostRequestBodyInput,
): Record<string, unknown> {
  return {
    type: input.type,
    date: input.publishAtUtc,
    shortLink: true,
    tags: [{ value: '', label: '' }],
    posts: [
      {
        integration: { id: input.integrationId },
        value: [{ content: input.content, image: [] as string[] }],
        settings: { __type: POSTIZ_TYPE_BY_CHANNEL[input.channel] },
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
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return {
        ok: false,
        status: 502,
        error: `Postiz avviste forespørselen (HTTP ${res.status})${detail ? `: ${detail.slice(0, 160)}` : ''}.`,
      };
    }
    const json = (await res.json()) as Array<{ postId?: string }>;
    const postId = json?.[0]?.postId?.trim();
    if (!postId) {
      return { ok: false, status: 502, error: 'Postiz returnerte ikke et gyldig utkast-id.' };
    }
    return { ok: true, postId, postizType };
  } catch {
    return { ok: false, status: 502, error: 'Kunne ikke nå Postiz akkurat nå.' };
  }
}