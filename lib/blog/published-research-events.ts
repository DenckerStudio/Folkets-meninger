import { getCmsBaseUrl, getCmsEditorKey } from '@/lib/cms/payload-client';

// Read only published post event keys for the research workflow's dedupe gate.
// The editor key stays on fm-web; the workflow authenticates as an ops caller.
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const PREFIX = 'research_topic:';
type PublishedResearchEvent = { sourceEvent: string; _status: 'published' };
type Result = { ok: true; docs: PublishedResearchEvent[] } | { ok: false; status: 502 | 503; error: string };
type Deps = { base?: string | null; editorKey?: string | null; fetcher?: typeof fetch };

export async function listPublishedResearchEvents(deps: Deps = {}): Promise<Result> {
  const base = deps.base === undefined ? getCmsBaseUrl() : deps.base;
  const key = deps.editorKey === undefined ? getCmsEditorKey() : deps.editorKey;
  if (!base || !key) return { ok: false, status: 503, error: 'CMS-redaktørtilgang mangler.' };

  const failed = { ok: false, status: 502, error: 'Kunne ikke verifisere publiserte research-hendelser.' } as const;
  const events = new Set<string>();
  const ids = new Set<string>();
  let total: number | null = null;
  try {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const params = new URLSearchParams({
        depth: '0', draft: 'false', limit: String(PAGE_SIZE), page: String(page),
        sort: 'id', 'where[_status][equals]': 'published',
        'select[sourceEvent]': 'true', 'select[_status]': 'true',
      });
      const response = await (deps.fetcher ?? fetch)(`${base.replace(/\/+$/, '')}/api/posts?${params}`, {
        method: 'GET', headers: { Authorization: `users API-Key ${key}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return failed;
      const data = await response.json();
      if (!data || !Array.isArray(data.docs) || !Number.isSafeInteger(data.totalPages) ||
          data.totalPages < 1 || data.totalPages > MAX_PAGES || data.page !== page ||
          data.hasNextPage !== (page < data.totalPages) || data.docs.length > PAGE_SIZE ||
          !Number.isSafeInteger(data.totalDocs) || data.totalDocs < 0 || data.totalDocs > PAGE_SIZE * MAX_PAGES ||
          data.totalPages !== Math.max(1, Math.ceil(data.totalDocs / PAGE_SIZE)) ||
          (total !== null && total !== data.totalDocs)) return failed;
      total = data.totalDocs;
      const expected = Math.max(0, Math.min(PAGE_SIZE, data.totalDocs - (page - 1) * PAGE_SIZE));
      if (data.docs.length !== expected) return failed;
      for (const item of data.docs) {
        if (!item || item._status !== 'published' ||
          (typeof item.id !== 'string' && typeof item.id !== 'number') || !String(item.id).trim() ||
          ids.has(String(item.id)) ||
          !('sourceEvent' in item) || (item.sourceEvent !== null && typeof item.sourceEvent !== 'string')) return failed;
        ids.add(String(item.id));
        if (typeof item.sourceEvent === 'string' && item.sourceEvent.startsWith(PREFIX)) {
          if (item.sourceEvent.length <= PREFIX.length || item.sourceEvent.length > 200) return failed;
          events.add(item.sourceEvent);
        }
      }
      if (!data.hasNextPage) {
        return { ok: true, docs: [...events].map(sourceEvent => ({ sourceEvent, _status: 'published' })) };
      }
    }
  } catch {
    // Don't log the URL, headers, response, or CMS exception.
    return failed;
  }
  return failed;
}
