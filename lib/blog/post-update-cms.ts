import { buildSignedHeaders } from '@/lib/cms/hmac';
import { getCmsBaseUrl } from '@/lib/cms/payload-client';
import type { BlogDraftCmsSource } from '@/lib/blog/blog-draft-sources';

export type CmsPostUpdateVisibility = 'visible' | 'hidden';

export type CmsPostUpdateRecord = {
  id: string;
  eventKey: string;
  updateDate: string;
  bodyMarkdown: string;
  publish: boolean;
  visibility: CmsPostUpdateVisibility;
  sources: BlogDraftCmsSource[];
};

export type CmsPostUpdateUpsertRequest = {
  slug: string;
  eventId: string;
  updateDate: string;
  bodyMarkdown: string;
  sources: BlogDraftCmsSource[];
  sourceCorpus: string;
  factReceipt: string;
  matchEvidence: unknown;
  publish: boolean;
};

export type CmsPostUpdateUpsertResult =
  | {
      ok: true;
      created: boolean;
      skippedHidden: boolean;
      id: string;
      eventKey: string;
      publish: boolean;
      visibility: CmsPostUpdateVisibility;
      slug: string;
    }
  | { ok: false; status: number; error: string };

function blogOpsSecret(): string | null {
  return process.env.REVALIDATE_SECRET?.trim() || null;
}

export async function cmsBlogOpsUpsertPostUpdate(
  request: CmsPostUpdateUpsertRequest,
): Promise<CmsPostUpdateUpsertResult> {
  const base = getCmsBaseUrl();
  const secret = blogOpsSecret();
  if (!base || !secret) {
    return { ok: false, status: 503, error: 'CMS eller REVALIDATE_SECRET er ikke konfigurert' };
  }

  const body = JSON.stringify(request);
  try {
    const res = await fetch(`${base}/api/blog-ops/post-updates/upsert`, {
      method: 'POST',
      headers: buildSignedHeaders(body, secret),
      body,
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      const error =
        json && typeof json.error === 'string' ? json.error : `CMS svarte med ${res.status}`;
      return { ok: false, status: res.status, error };
    }
    if (!json || typeof json !== 'object') {
      return { ok: false, status: 502, error: 'Ugyldig CMS-svar' };
    }
    return {
      ok: true,
      created: json.created === true,
      skippedHidden: json.skippedHidden === true,
      id: String(json.id ?? ''),
      eventKey: String(json.eventKey ?? ''),
      publish: json.publish === true,
      visibility: json.visibility === 'hidden' ? 'hidden' : 'visible',
      slug: String(json.slug ?? request.slug),
    };
  } catch (error) {
    console.error('[cms] blog-ops post-updates upsert failed', error);
    return { ok: false, status: 502, error: 'Kunne ikke nå CMS' };
  }
}