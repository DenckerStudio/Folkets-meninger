import 'server-only';
import { z } from 'zod';

const MAX_SCHEMA_BYTES = 8 * 1024 * 1024;
const archiveMetadata = z.object({
  paths: z.object({
    '/rpc/change_godkjenning_archive': z.object({
      post: z.object({ responses: z.record(z.string(), z.object({})).refine(r => Object.keys(r).length > 0) }),
    }),
  }),
});

type Candidates = 'empty' | 'present' | 'unknown';

/** Only studio candidates. Never infer the state of the combined editorial queue. */
export async function checkPublishingReadiness(): Promise<Candidates> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) return 'unknown';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  const request = (path: string, accept = 'application/json') =>
    fetch(`${base}/rest/v1/${path}`, {
      method: 'GET', cache: 'no-store', redirect: 'error', signal: controller.signal,
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: accept },
    });

  async function rows(path: string): Promise<unknown[]> {
    const response = await request(path);
    if (response.status !== 200) throw new Error();
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error();
    return data;
  }

  async function pending(table: string, ref: string) {
    const query = new URLSearchParams({
      select: 'workflow_status',
      workflow_status: 'eq.til_godkjenning',
      or: `(${ref}.is.null,${ref}.eq."")`,
      queue_archived_at: 'is.null',
      queue_archived_reason: 'is.null',
      limit: '1',
    });
    const data = await rows(`${table}?${query}`);
    if (data.length === 0) return false;
    if (data.length !== 1 || (data[0] as { workflow_status?: string })?.workflow_status !== 'til_godkjenning') {
      throw new Error();
    }
    return true;
  }

  async function archiveSchema() {
    const data = await rows('godkjenning_queue_archive?select=id,item_key,content_type,content_id,archived_at,archived_reason,title_snapshot,auto_archived,restored_at&limit=0');
    if (data.length) throw new Error();
  }

  async function archiveRoute() {
    // Limit decoded bytes as well as advertised size, including chunked responses.
    const response = await request('', 'application/openapi+json');
    if (response.status !== 200 || !response.body ||
        Number(response.headers.get('content-length')) > MAX_SCHEMA_BYTES) throw new Error();

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let bytes = 0;
    let json = '';
    try {
      while (true) {
        controller.signal.throwIfAborted();
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_SCHEMA_BYTES) throw new Error();
        json += decoder.decode(value, { stream: true });
      }
      archiveMetadata.parse(JSON.parse(json + decoder.decode()));
    } finally {
      reader.releaseLock();
    }
  }

  try {
    const [some, newsletter] = await Promise.all([
      pending('publishing_some_drafts', 'postiz_draft_ref'),
      pending('publishing_newsletter_drafts', 'listmonk_campaign_ref'),
      archiveSchema(),
      archiveRoute(),
    ]);
    return some || newsletter ? 'present' : 'empty';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
