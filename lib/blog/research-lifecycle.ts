import { getCmsBaseUrl, getCmsEditorKey } from '@/lib/cms/payload-client';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_REQUEST_IDS = 100;
const REQUEST_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PREFIX = 'research_topic:';

type State = 'published' | 'pending' | 'expired' | 'rejected' | 'unknown';
type Counts = Record<State, number>;
type NextAction = 'already_published' | 'review_existing' | 'recover_existing' |
  'do_not_regenerate' | 'verify_history' | 'verify_status';
type Lifecycle = { requestId: string; counts: Counts; nextAction: NextAction };
type Result = { ok: true; docs: Lifecycle[] } |
  { ok: false; status: 400 | 502 | 503; error: string };
type Deps = { base?: string | null; editorKey?: string | null; fetcher?: typeof fetch };
type Partition = { status: 'published' | 'draft'; expired?: boolean };

export function parseResearchRequestIds(input: unknown): string[] | null {
  if (!Array.isArray(input) || !input.length || input.length > MAX_REQUEST_IDS ||
      !input.every((id): id is string => typeof id === 'string' && REQUEST_ID.test(id))) return null;
  return [...new Set(input)];
}

function emptyCounts(): Counts {
  return { published: 0, pending: 0, expired: 0, rejected: 0, unknown: 0 };
}

function actionFor(counts: Counts): NextAction {
  if (counts.published) return 'already_published';
  if (counts.unknown) return 'verify_status';
  if (counts.pending) return 'review_existing';
  if (counts.rejected) return 'do_not_regenerate';
  if (counts.expired) return 'recover_existing';
  // No live match is not permission to generate: a historical record may be deleted,
  // or an article may have used a different event identity.
  return 'verify_history';
}

type CmsRow = {
  id: string | number;
  _status: 'published' | 'draft';
  sourceEvent: string | null;
  review?: { state?: unknown } | null;
  expiredAt?: unknown;
};

function classify(row: CmsRow, partition: Partition): State {
  if (partition.status === 'published') return 'published';
  if (row.review?.state === 'avvist') return 'rejected';
  if (partition.expired) {
    return typeof row.expiredAt === 'string' && Number.isFinite(Date.parse(row.expiredAt))
      ? 'expired' : 'unknown';
  }
  if (row.expiredAt != null) return 'unknown';
  return ['ny', 'til_vurdering', 'godkjent'].includes(String(row.review?.state)) ? 'pending' : 'unknown';
}

async function readPartition(base: string, key: string, partition: Partition,
  fetcher: typeof fetch, deadline: AbortSignal) {
  const rows: Array<{ row: CmsRow; state: State }> = [];
  const ids = new Set<string>();
  let total: number | null = null;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({
      depth: '0', draft: String(partition.status === 'draft'),
      limit: String(PAGE_SIZE), page: String(page), sort: 'id',
      'where[_status][equals]': partition.status,
      'select[sourceEvent]': 'true', 'select[_status]': 'true',
      'select[expiredAt]': 'true', 'select[review][state]': 'true',
    });
    if (partition.expired !== undefined) params.set('where[expiredAt][exists]', String(partition.expired));
    const response = await fetcher(`${base.replace(/\/+$/, '')}/api/posts?${params}`, {
      method: 'GET', headers: { Authorization: `users API-Key ${key}` },
      cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([deadline, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) throw new Error('CMS unavailable');
    const data = await response.json();
    if (!data || !Array.isArray(data.docs) || data.page !== page ||
        !Number.isSafeInteger(data.totalDocs) || data.totalDocs < 0 ||
        data.totalDocs > PAGE_SIZE * MAX_PAGES ||
        !Number.isSafeInteger(data.totalPages) || data.totalPages < 1 ||
        data.totalPages > MAX_PAGES ||
        data.totalPages !== Math.max(1, Math.ceil(data.totalDocs / PAGE_SIZE)) ||
        data.hasNextPage !== (page < data.totalPages) ||
        (total !== null && total !== data.totalDocs) ||
        data.docs.length !== Math.max(0, Math.min(PAGE_SIZE, data.totalDocs - (page-1)*PAGE_SIZE))) {
      throw new Error('Incomplete CMS coverage');
    }
    total = data.totalDocs;
    for (const row of data.docs as CmsRow[]) {
      if (!row || (typeof row.id !== 'string' && typeof row.id !== 'number') || !String(row.id).trim() ||
          row._status !== partition.status || ids.has(String(row.id)) ||
          !Object.hasOwn(row, 'sourceEvent') || (row.sourceEvent !== null && typeof row.sourceEvent !== 'string')) {
        throw new Error('Invalid CMS coverage row');
      }
      ids.add(String(row.id));
      rows.push({ row, state: classify(row, partition) });
    }
    if (!data.hasNextPage) return rows;
  }
  throw new Error('Incomplete CMS coverage');
}

/** Read only current editorial states, not post bodies or event log entries. */
export async function listResearchLifecycle(input: unknown, deps: Deps = {}): Promise<Result> {
  const ids = parseResearchRequestIds(input);
  if (!ids) return { ok: false, status: 400, error: 'Ugyldige research-ID-er.' };
  const base = deps.base === undefined ? getCmsBaseUrl() : deps.base;
  const key = deps.editorKey === undefined ? getCmsEditorKey() : deps.editorKey;
  if (!base || !key) return { ok: false, status: 503, error: 'CMS-redaktørtilgang mangler.' };
  try {
    const deadline = AbortSignal.timeout(18_000);
    const partitions = await Promise.all([
      { status: 'published' }, { status: 'draft', expired: false }, { status: 'draft', expired: true },
    ].map(partition => readPartition(base, key, partition as Partition, deps.fetcher ?? fetch, deadline)));
    // Reject duplicate rows across partitions: concurrent publishing, restoring or
    // expiring makes the read uncertain. Never infer missing coverage from that.
    const seen = new Set<string>();
    const countsById = new Map(ids.map(id => [id, emptyCounts()]));
    for (const { row, state } of partitions.flat()) {
      if (seen.has(String(row.id))) throw new Error('Ambiguous CMS coverage');
      seen.add(String(row.id));
      if (!row.sourceEvent?.startsWith(PREFIX)) continue;
      const requestId = row.sourceEvent.slice(PREFIX.length).split(':', 1)[0];
      const counts = countsById.get(requestId);
      if (counts) counts[state]++;
    }
    return { ok: true, docs: ids.map(requestId => {
      const counts = countsById.get(requestId)!;
      return { requestId, counts, nextAction: actionFor(counts) };
    }) };
  } catch {
    return { ok: false, status: 502, error: 'Kunne ikke verifisere gjeldende research-utkast.' };
  }
}
