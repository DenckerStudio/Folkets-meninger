import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import {
  readGlitchTipAdminUrl,
} from '@/lib/admin/system-health/glitchtip';
import type {
  DriftGlitchTipIssue,
  DriftGlitchTipIssuesPayload,
  GlitchTipProjectFilter,
} from '@/lib/admin/drift/types';

type GlitchTipIssueRow = Record<string, unknown>;

const PAGE_LIMIT = 50;

function readGlitchTipApiBaseUrl(): string | null {
  const candidates = [
    process.env.GLITCHTIP_API_URL?.trim(),
    process.env.GLITCHTIP_ADMIN_URL?.trim(),
  ];
  for (const raw of candidates) {
    const validated = validateAdminToolUrl(raw);
    if (validated) return validated.replace(/\/+$/, '');
  }
  return null;
}

export function parseGlitchTipNumericCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.trunc(parsed);
  }
  return 0;
}

function projectSlugFromRow(row: GlitchTipIssueRow): string | null {
  const project = row.project;
  if (typeof project === 'string' && project.trim()) return project.trim();
  if (project && typeof project === 'object') {
    const slug = (project as { slug?: string }).slug;
    if (typeof slug === 'string' && slug.trim()) return slug.trim();
  }
  return null;
}

export function projectLabelFromSlug(slug: string | null): string {
  if (!slug) return 'Ukjent prosjekt';
  const lower = slug.toLowerCase();
  if (lower.includes('admin')) return 'fm-admin';
  if (lower.includes('web') || lower.includes('fm')) return 'fm-web';
  return slug;
}

export function isGlitchTipFmProductProject(slug: string | null): boolean {
  const label = projectLabelFromSlug(slug).toLowerCase();
  return label === 'fm-admin' || label === 'fm-web';
}

function matchesProjectFilter(row: GlitchTipIssueRow, filter: GlitchTipProjectFilter): boolean {
  const slug = projectSlugFromRow(row);
  if (!isGlitchTipFmProductProject(slug)) return false;
  if (filter === 'alle') return true;
  const label = projectLabelFromSlug(slug).toLowerCase();
  if (filter === 'fm-admin') return label === 'fm-admin' || (slug?.toLowerCase().includes('admin') ?? false);
  if (filter === 'fm-web') {
    return label === 'fm-web' || (slug?.toLowerCase().includes('web') ?? false) || (slug?.toLowerCase().includes('folkets') ?? false);
  }
  return false;
}

function mapIssueRow(row: GlitchTipIssueRow): DriftGlitchTipIssue | null {
  const id = row.id != null ? String(row.id) : '';
  if (!id) return null;
  const slug = projectSlugFromRow(row);
  if (!isGlitchTipFmProductProject(slug)) return null;

  const title = typeof row.title === 'string' && row.title.trim() ? row.title.trim() : 'Uten tittel';
  const culprit = typeof row.culprit === 'string' ? row.culprit : null;
  const lastSeen = typeof row.lastSeen === 'string' ? row.lastSeen : null;
  const eventCount = parseGlitchTipNumericCount(row.count);
  const userCount = parseGlitchTipNumericCount(row.userCount);
  const status = typeof row.status === 'string' ? row.status : 'unresolved';

  return {
    id,
    title,
    culprit,
    lastSeen,
    eventCount,
    userCount,
    projectSlug: slug,
    projectLabel: projectLabelFromSlug(slug),
    status,
  };
}

function buildIssuesUrl(baseUrl: string, organizationSlug: string, filter: GlitchTipProjectFilter): string {
  const queryParts = ['is:unresolved'];
  if (filter === 'fm-web') queryParts.push('project:fm-web');
  if (filter === 'fm-admin') queryParts.push('project:fm-admin');
  const query = queryParts.join(' ');
  return `${baseUrl}/api/0/organizations/${encodeURIComponent(organizationSlug)}/issues/?query=${encodeURIComponent(query)}&limit=${PAGE_LIMIT}`;
}

export async function loadDriftGlitchTipIssues(
  filter: GlitchTipProjectFilter,
  fetchImpl: FetchFn = fetch,
): Promise<DriftGlitchTipIssuesPayload> {
  const token = process.env.GLITCHTIP_API_TOKEN?.trim();
  const organizationSlug = process.env.GLITCHTIP_ORGANIZATION_SLUG?.trim();
  if (!token || !organizationSlug) {
    return { status: 'not_configured' };
  }

  const baseUrl = readGlitchTipApiBaseUrl();
  if (!baseUrl) {
    return { status: 'not_configured' };
  }

  const url = buildIssuesUrl(baseUrl, organizationSlug, filter);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
  } catch {
    return { status: 'unavailable', message: 'Kunne ikke nå GlitchTip.' };
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    return { status: 'unavailable', message: 'GlitchTip svarte med feil.' };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { status: 'unavailable', message: 'Ugyldig svar fra GlitchTip.' };
  }

  if (!Array.isArray(data)) {
    return { status: 'unavailable', message: 'Uventet liste fra GlitchTip.' };
  }

  const issues = data
    .filter((row) => matchesProjectFilter(row as GlitchTipIssueRow, filter))
    .map((row) => mapIssueRow(row as GlitchTipIssueRow))
    .filter((row): row is DriftGlitchTipIssue => row !== null);

  return {
    status: 'ready',
    adminUrl: readGlitchTipAdminUrl(),
    issues,
  };
}

export type GlitchTipIssueDisposition = 'resolved' | 'ignored';

async function fetchGlitchTipIssueById(
  issueId: string,
  baseUrl: string,
  organizationSlug: string,
  token: string,
  fetchImpl: FetchFn,
): Promise<GlitchTipIssueRow | null> {
  const url = `${baseUrl}/api/0/organizations/${encodeURIComponent(organizationSlug)}/issues/${encodeURIComponent(issueId)}/`;
  const result = await fetchJsonWithTimeout<GlitchTipIssueRow>(
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
    fetchImpl,
    8_000,
  );
  if (!result.ok) return null;
  return result.data;
}

export async function updateDriftGlitchTipIssue(
  issueId: string,
  disposition: GlitchTipIssueDisposition,
  fetchImpl: FetchFn = fetch,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const token = process.env.GLITCHTIP_API_TOKEN?.trim();
  const organizationSlug = process.env.GLITCHTIP_ORGANIZATION_SLUG?.trim();
  const trimmedId = issueId.trim();
  if (!token || !organizationSlug || !trimmedId) {
    return { ok: false, status: 503, message: 'GlitchTip er ikke konfigurert.' };
  }

  const baseUrl = readGlitchTipApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 503, message: 'GlitchTip er ikke konfigurert.' };
  }

  const existing = await fetchGlitchTipIssueById(
    trimmedId,
    baseUrl,
    organizationSlug,
    token,
    fetchImpl,
  );
  const slug = existing ? projectSlugFromRow(existing) : null;
  if (!existing || !isGlitchTipFmProductProject(slug)) {
    return { ok: false, status: 403, message: 'Feilen tilhører ikke fm-web eller fm-admin.' };
  }

  const url = `${baseUrl}/api/0/organizations/${encodeURIComponent(organizationSlug)}/issues/${encodeURIComponent(trimmedId)}/`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: disposition }),
      signal: controller.signal,
    });
  } catch {
    return { ok: false, status: 502, message: 'Kunne ikke oppdatere feilen.' };
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    return { ok: false, status: response.status, message: 'GlitchTip avviste oppdateringen.' };
  }

  return { ok: true };
}