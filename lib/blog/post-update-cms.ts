import { buildSignedHeaders } from '@/lib/cms/hmac';
import { getCmsBaseUrl } from '@/lib/cms/payload-client';
import { blogOpsSigningSecret } from '@/lib/cms/blog-ops-secret';
import type { BlogDraftCmsSource } from '@/lib/blog/blog-draft-sources';

export type CmsPostUpdateVisibility = 'visible' | 'hidden';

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

export type CmsOpsPostUpdateRow = {
  postId: string;
  eventKey: string;
  eventId: string;
  updateDate: string;
  status: 'published' | 'draft';
  visibility: CmsPostUpdateVisibility;
  bodyMarkdown: string;
};

export type CmsOpsPostUpdatesListResult =
  | {
      ok: true;
      docs: CmsOpsPostUpdateRow[];
      sourceEvents: Record<string, string | null>;
      page: number;
      totalPages: number;
      totalDocs: number;
    }
  | { ok: false; status: number; error: string };

async function signedBlogOpsFetch(path: string, requestBody: string): Promise<Response> {
  const base = getCmsBaseUrl();
  const secret = blogOpsSigningSecret();
  if (!base || !secret) {
    throw new Error('CMS eller REVALIDATE_SECRET er ikke konfigurert');
  }
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: buildSignedHeaders(requestBody, secret),
    body: requestBody,
    cache: 'no-store',
  });
}

export async function cmsBlogOpsUpsertPostUpdate(
  request: CmsPostUpdateUpsertRequest,
): Promise<CmsPostUpdateUpsertResult> {
  const body = JSON.stringify(request);
  try {
    const res = await signedBlogOpsFetch('/api/blog-ops/post-updates/upsert', body);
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

export async function cmsBlogOpsListPostUpdates(args: {
  postIds: string[];
  page: number;
  limit: number;
}): Promise<CmsOpsPostUpdatesListResult> {
  const body = JSON.stringify({
    postIds: args.postIds,
    page: args.page,
    limit: args.limit,
  });
  try {
    const res = await signedBlogOpsFetch('/api/blog-ops/post-updates/list', body);
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      const error =
        json && typeof json.error === 'string' ? json.error : `CMS svarte med ${res.status}`;
      return { ok: false, status: res.status, error };
    }
    if (!json || !Array.isArray(json.docs)) {
      return { ok: false, status: 502, error: 'Ugyldig CMS-listesvar' };
    }
    const docs = (json.docs as Record<string, unknown>[]).map((row) => ({
      postId: String(row.postId ?? ''),
      eventKey: String(row.eventKey ?? ''),
      eventId: String(row.eventId ?? ''),
      updateDate: String(row.updateDate ?? '').slice(0, 10),
      status: row.status === 'published' ? ('published' as const) : ('draft' as const),
      visibility: (row.visibility === 'hidden' ? 'hidden' : 'visible') as CmsPostUpdateVisibility,
      bodyMarkdown: String(row.bodyMarkdown ?? ''),
    }));
    return {
      ok: true,
      docs,
      sourceEvents: Object.fromEntries(args.postIds.map((id) => {
        const value = (json.sourceEvents as Record<string, unknown> | undefined)?.[id];
        return [id, typeof value === 'string' ? value : null];
      })),
      page: typeof json.page === 'number' ? json.page : args.page,
      totalPages: typeof json.totalPages === 'number' ? json.totalPages : 1,
      totalDocs: typeof json.totalDocs === 'number' ? json.totalDocs : docs.length,
    };
  } catch (error) {
    console.error('[cms] blog-ops post-updates list failed', error);
    return { ok: false, status: 502, error: 'Kunne ikke nå CMS' };
  }
}