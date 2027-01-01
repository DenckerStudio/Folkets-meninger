import 'server-only';

type Candidates = 'empty' | 'present' | 'unknown';

/** Only studio candidates. Never infer the state of the combined editorial queue. */
export async function checkPublishingReadiness(): Promise<Candidates> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) return 'unknown';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  const request = (path: string, method: 'GET' | 'OPTIONS') =>
    fetch(`${base}/rest/v1/${path}`, {
      method, cache: 'no-store', redirect: 'error', signal: controller.signal,
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
    });

  async function rows(path: string): Promise<unknown[]> {
    const response = await request(path, 'GET');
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
    // PostgREST route metadata only. Never invoke the mutating function.
    const response = await request('rpc/change_godkjenning_archive', 'OPTIONS');
    const methods = response.headers.get('allow')?.split(',').map(method => method.trim());
    if (!response.ok || !methods?.includes('POST')) throw new Error();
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
