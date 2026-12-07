/**
 * Pure gate logic for n8n workflow «Folkets blog drafts» (node «Daily cap gate»).
 * Source of truth for tests; N8N Expert should keep live workflow JS in sync.
 */

export const BLOG_DRAFT_CONTENT_FAILURE_LOCK = 2;
export const BLOG_DRAFT_INFRA_FAILURE_CAP = 3;
export const BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const BLOG_DRAFT_INFRA_FAILURE_RE =
  /^(infra:\s*)?HTTP (0|401|403|404|408|429|5\d\d)\b|^infra:|timed? ?out|timeout|ETIMEDOUT|ECONNRE|ECONNABORTED|ENOTFOUND|EAI_AGAIN|socket hang up|network/i;

export type BlogDraftEventRow = {
  event_key: string;
  status: string;
  reason?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
};

function rowTimestampMs(row: BlogDraftEventRow): number {
  const raw = String(row.created_at || row.createdAt || '');
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isBlogDraftInfraPostFailure(row: Pick<BlogDraftEventRow, 'status' | 'reason'>): boolean {
  return row.status === 'post_failed' && BLOG_DRAFT_INFRA_FAILURE_RE.test(String(row.reason || ''));
}

export function isBlogDraftContentFailure(row: Pick<BlogDraftEventRow, 'status' | 'reason'>): boolean {
  return row.status === 'dropped' || (row.status === 'post_failed' && !isBlogDraftInfraPostFailure(row));
}

export function countBlogDraftInfraFailuresInWindow(
  rows: readonly BlogDraftEventRow[],
  eventKey: string,
  nowMs: number,
  windowMs: number = BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS,
): number {
  const since = nowMs - windowMs;
  return rows.filter((row) => {
    if (row.event_key !== eventKey || !isBlogDraftInfraPostFailure(row)) return false;
    const ts = rowTimestampMs(row);
    return ts > 0 && ts >= since && ts <= nowMs;
  }).length;
}

export function countBlogDraftContentFailures(
  rows: readonly BlogDraftEventRow[],
  eventKey: string,
): number {
  return rows.filter((row) => row.event_key === eventKey && isBlogDraftContentFailure(row)).length;
}

export function isBlogDraftEventKeyBlocked(
  rows: readonly BlogDraftEventRow[],
  eventKey: string,
  nowMs: number,
  options?: {
    contentFailureLock?: number;
    infraFailureCap?: number;
    infraWindowMs?: number;
  },
): boolean {
  const contentLock = options?.contentFailureLock ?? BLOG_DRAFT_CONTENT_FAILURE_LOCK;
  const infraCap = options?.infraFailureCap ?? BLOG_DRAFT_INFRA_FAILURE_CAP;
  const infraWindowMs = options?.infraWindowMs ?? BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS;

  if (rows.some((row) => row.event_key === eventKey && ['drafted', 'duplicate'].includes(row.status))) {
    return true;
  }
  if (countBlogDraftContentFailures(rows, eventKey) >= contentLock) {
    return true;
  }
  if (countBlogDraftInfraFailuresInWindow(rows, eventKey, nowMs, infraWindowMs) >= infraCap) {
    return true;
  }
  return false;
}

export function blogDraftBlockedEventKeys(
  rows: readonly BlogDraftEventRow[],
  nowMs: number,
  options?: {
    contentFailureLock?: number;
    infraFailureCap?: number;
    infraWindowMs?: number;
  },
): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    if (row.event_key) keys.add(row.event_key);
  }
  return [...keys].filter((eventKey) => isBlogDraftEventKeyBlocked(rows, eventKey, nowMs, options));
}