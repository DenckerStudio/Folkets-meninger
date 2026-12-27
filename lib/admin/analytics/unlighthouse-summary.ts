import 'server-only';

import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';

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

function readUnlighthouseAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UNLIGHTHOUSE_ADMIN_URL?.trim());
}

function readUnlighthouseReportUrl(): string | null {
  return validateAdminToolUrl(process.env.UNLIGHTHOUSE_REPORT_JSON_URL?.trim());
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

function parseUnlighthousePayload(
  json: unknown,
): { generatedAt: string | null; pages: AdminUnlighthousePageScore[] } | null {
  if (!json || typeof json !== 'object') return null;
  const root = json as Record<string, unknown>;
  const generatedAt =
    typeof root.generatedAt === 'string'
      ? root.generatedAt
      : typeof root.scannedAt === 'string'
        ? root.scannedAt
        : typeof root.createdAt === 'string'
          ? root.createdAt
          : null;

  const pages: AdminUnlighthousePageScore[] = [];
  const reports = Array.isArray(root.reports) ? root.reports : [];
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
    pages.push({
      path,
      scores: scoresFromCategories(categories),
    });
  }

  if (pages.length === 0 && root.categories) {
    pages.push({
      path: '/',
      scores: scoresFromCategories(root.categories),
    });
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

export async function loadAdminUnlighthouseSummary(
  fetchImpl: FetchFn = fetch,
): Promise<AdminUnlighthouseSummaryResult> {
  const adminUrl = readUnlighthouseAdminUrl();
  const reportUrl = readUnlighthouseReportUrl();
  if (!adminUrl && !reportUrl) {
    return { status: 'not_configured' };
  }

  if (!reportUrl) {
    return adminUrl
      ? { status: 'unavailable', adminUrl }
      : { status: 'not_configured' };
  }

  const result = await fetchJsonWithTimeout<unknown>(
    reportUrl,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    },
    fetchImpl,
  );

  if (!result.ok) {
    return { status: 'unavailable' };
  }

  const parsed = parseUnlighthousePayload(result.data);
  if (!parsed) {
    return { status: 'unavailable' };
  }

  return {
    status: 'ready',
    adminUrl: adminUrl ?? reportUrl,
    generatedAt: parsed.generatedAt,
    aggregate: averageScores(parsed.pages),
    pages: parsed.pages.slice(0, 8),
  };
}