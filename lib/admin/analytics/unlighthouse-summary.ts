import 'server-only';

import { validateAdminToolUrl, validatePublicAdminBrowserUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { responseBodyLooksLikeHtml, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { SYSTEM_HEALTH_FETCH_TIMEOUT_MS } from '@/lib/admin/system-health/types';

import type {
  AdminUnlighthouseCategoryScores,
  AdminUnlighthousePageScore,
  AdminUnlighthouseSummaryResult,
} from '@/lib/admin/analytics/unlighthouse-summary.shared';

export type {
  AdminUnlighthouseCategoryScores,
  AdminUnlighthousePageScore,
  AdminUnlighthouseSummaryResult,
} from '@/lib/admin/analytics/unlighthouse-summary.shared';

const LOW_SCORE_THRESHOLD = 50;
const MAX_PAGES = 12;

function readUnlighthouseAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UNLIGHTHOUSE_ADMIN_URL?.trim());
}

function readUnlighthouseReportUrlOverride(): string | null {
  return validateAdminToolUrl(process.env.UNLIGHTHOUSE_REPORT_JSON_URL?.trim());
}

function defaultUnlighthouseReportUrl(adminUrl: string): string | null {
  const base = adminUrl.endsWith('/') ? adminUrl : `${adminUrl}/`;
  try {
    return new URL('ci-result.json', base).href;
  } catch {
    return null;
  }
}

function resolveUnlighthouseReportUrl(): { adminUrl: string | null; reportUrl: string | null } {
  const adminUrl = readUnlighthouseAdminUrl();
  const override = readUnlighthouseReportUrlOverride();
  if (override) {
    return { adminUrl, reportUrl: override };
  }
  if (!adminUrl) {
    return { adminUrl: null, reportUrl: null };
  }
  return { adminUrl, reportUrl: defaultUnlighthouseReportUrl(adminUrl) };
}

function scoreFromUnknown(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const scaled = value <= 1 ? Math.round(value * 100) : Math.round(value);
  if (scaled < 0 || scaled > 100) return null;
  return scaled;
}

function scoresFromCategories(raw: unknown): AdminUnlighthouseCategoryScores {
  const categories =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = (key: string) => {
    const entry = categories[key];
    if (entry && typeof entry === 'object') {
      return scoreFromUnknown((entry as { score?: unknown }).score);
    }
    return scoreFromUnknown(entry);
  };
  return {
    performance: pick('performance'),
    accessibility: pick('accessibility'),
    seo: pick('seo'),
    bestPractices: pick('best-practices') ?? pick('bestPractices'),
  };
}

function pathFromReportRow(row: Record<string, unknown>): string | null {
  const path =
    typeof row.path === 'string'
      ? row.path
      : typeof row.route === 'string'
        ? row.route
        : typeof row.url === 'string'
          ? row.url
          : null;
  if (!path) return null;
  try {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      const url = new URL(path);
      return url.pathname || '/';
    }
  } catch {
    return null;
  }
  return path.startsWith('/') ? path : `/${path}`;
}

function reportRowsFromPayload(json: unknown): unknown[] {
  if (Array.isArray(json)) return json;
  if (!json || typeof json !== 'object') return [];
  const root = json as Record<string, unknown>;
  if (Array.isArray(root.reports)) return root.reports;
  if (Array.isArray(root.results)) return root.results;
  return [];
}

function generatedAtFromPayload(json: unknown): string | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const root = json as Record<string, unknown>;
  if (typeof root.generatedAt === 'string') return root.generatedAt;
  if (typeof root.scannedAt === 'string') return root.scannedAt;
  if (typeof root.createdAt === 'string') return root.createdAt;
  return null;
}

function pageHasLowScore(scores: AdminUnlighthouseCategoryScores): boolean {
  return (
    (scores.performance != null && scores.performance < LOW_SCORE_THRESHOLD) ||
    (scores.accessibility != null && scores.accessibility < LOW_SCORE_THRESHOLD) ||
    (scores.seo != null && scores.seo < LOW_SCORE_THRESHOLD) ||
    (scores.bestPractices != null && scores.bestPractices < LOW_SCORE_THRESHOLD)
  );
}

function worstPageScore(scores: AdminUnlighthouseCategoryScores): number {
  const values = [
    scores.performance,
    scores.accessibility,
    scores.seo,
    scores.bestPractices,
  ].filter((value): value is number => value != null);
  if (values.length === 0) return 101;
  return Math.min(...values);
}

function parseUnlighthousePayload(
  json: unknown,
): { generatedAt: string | null; pages: AdminUnlighthousePageScore[] } | null {
  const reports = reportRowsFromPayload(json);
  const generatedAt = generatedAtFromPayload(json);

  const pages: AdminUnlighthousePageScore[] = [];
  for (const item of reports) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const path = pathFromReportRow(row);
    if (!path) continue;
    const report = row.report && typeof row.report === 'object' ? row.report : row;
    const categories =
      report && typeof report === 'object'
        ? (report as Record<string, unknown>).categories ?? report
        : row.categories;
    const scores = scoresFromCategories(categories);
    pages.push({
      path,
      scores,
      belowThreshold: pageHasLowScore(scores),
    });
  }

  if (pages.length === 0 && json && typeof json === 'object' && !Array.isArray(json)) {
    const root = json as Record<string, unknown>;
    if (root.categories) {
      const scores = scoresFromCategories(root.categories);
      pages.push({
        path: '/',
        scores,
        belowThreshold: pageHasLowScore(scores),
      });
    }
  }

  if (pages.length === 0) return null;
  return { generatedAt, pages };
}

function averageScores(pages: AdminUnlighthousePageScore[]): AdminUnlighthouseCategoryScores {
  const keys = ['performance', 'accessibility', 'seo', 'bestPractices'] as const;
  const aggregate: AdminUnlighthouseCategoryScores = {
    performance: null,
    accessibility: null,
    seo: null,
    bestPractices: null,
  };
  for (const key of keys) {
    const values = pages.map((page) => page.scores[key]).filter((v): v is number => v !== null);
    if (values.length === 0) continue;
    aggregate[key] = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  }
  return aggregate;
}

function sortPagesByLowestScore(pages: AdminUnlighthousePageScore[]): AdminUnlighthousePageScore[] {
  return [...pages].sort((a, b) => worstPageScore(a.scores) - worstPageScore(b.scores));
}

async function fetchUnlighthouseReportJson(
  reportUrl: string,
  fetchImpl: FetchFn,
): Promise<{ ok: true; data: unknown } | { ok: false; reason: 'timeout' | 'network' | 'http' | 'invalid_response'; status?: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SYSTEM_HEALTH_FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(reportUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, reason: 'http', status: response.status };
    }
    const contentType = response.headers.get('content-type');
    const text = await response.text();
    if (responseBodyLooksLikeHtml(contentType, text)) {
      return { ok: false, reason: 'invalid_response' };
    }
    const trimmed = text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return { ok: false, reason: 'invalid_response' };
    }
    try {
      return { ok: true, data: JSON.parse(text) as unknown };
    } catch {
      return { ok: false, reason: 'invalid_response' };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, reason: 'timeout' };
    }
    return { ok: false, reason: 'network' };
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadAdminUnlighthouseSummary(
  fetchImpl: FetchFn = fetch,
): Promise<AdminUnlighthouseSummaryResult> {
  const { adminUrl, reportUrl } = resolveUnlighthouseReportUrl();
  const browserAdminUrl =
    validatePublicAdminBrowserUrl(adminUrl) ??
    validatePublicAdminBrowserUrl(process.env.UNLIGHTHOUSE_ADMIN_URL?.trim());

  if (!reportUrl) {
    return { status: 'not_configured' };
  }

  const result = await fetchUnlighthouseReportJson(reportUrl, fetchImpl);

  if (!result.ok) {
    return {
      status: 'unavailable',
      ...(browserAdminUrl ? { browserAdminUrl } : {}),
      message:
        result.reason === 'invalid_response'
          ? 'Unlighthouse-rapporten var ikke gyldig JSON (sjekk tilgang og URL).'
          : undefined,
    };
  }

  const parsed = parseUnlighthousePayload(result.data);
  if (!parsed) {
    return {
      status: 'unavailable',
      ...(browserAdminUrl ? { browserAdminUrl } : {}),
      message: 'Unlighthouse-rapporten inneholdt ingen sider.',
    };
  }

  const sortedPages = sortPagesByLowestScore(parsed.pages).slice(0, MAX_PAGES);

  return {
    status: 'ready',
    browserAdminUrl,
    generatedAt: parsed.generatedAt,
    aggregate: averageScores(parsed.pages),
    pages: sortedPages,
  };
}