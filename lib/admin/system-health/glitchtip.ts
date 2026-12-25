import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthGlitchTip } from '@/lib/admin/system-health/types';

const DEFAULT_GLITCHTIP_ADMIN_URL = 'https://errors.heyklever.app';
const UNRESOLVED_QUERY = 'is:unresolved';
const PAGE_LIMIT = 100;
const MAX_PAGES = 3;

type GlitchTipIssueRow = Record<string, unknown>;

type GlitchTipIssueListResponse = GlitchTipIssueRow[];

function readGlitchTipApiBaseUrl(): string | null {
  const candidates = [
    process.env.GLITCHTIP_API_URL?.trim(),
    process.env.GLITCHTIP_ADMIN_URL?.trim(),
  ];
  for (const raw of candidates) {
    const validated = validateAdminToolUrl(raw ?? DEFAULT_GLITCHTIP_ADMIN_URL);
    if (validated) return validated.replace(/\/+$/, '');
  }
  return validateAdminToolUrl(DEFAULT_GLITCHTIP_ADMIN_URL)?.replace(/\/+$/, '') ?? null;
}

export function readGlitchTipAdminUrl(): string {
  const validated = validateAdminToolUrl(
    process.env.GLITCHTIP_ADMIN_URL?.trim() ?? DEFAULT_GLITCHTIP_ADMIN_URL,
  );
  return validated ?? DEFAULT_GLITCHTIP_ADMIN_URL;
}

function parseLinkHeaderNext(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const section = part.trim();
    if (!section.includes('rel="next"')) continue;
    const match = section.match(/<([^>]+)>/);
    if (match?.[1]) return match[1];
  }
  return null;
}

export async function loadSystemHealthGlitchTip(
  fetchImpl: FetchFn = fetch,
): Promise<SystemHealthGlitchTip> {
  const token = process.env.GLITCHTIP_API_TOKEN?.trim();
  const organizationSlug = process.env.GLITCHTIP_ORGANIZATION_SLUG?.trim();
  if (!token || !organizationSlug) {
    return { status: 'not_configured' };
  }

  const baseUrl = readGlitchTipApiBaseUrl();
  if (!baseUrl) {
    return { status: 'not_configured' };
  }

  let unresolvedIssues = 0;
  let unresolvedCountCapped = false;
  let nextUrl: string | null =
    `${baseUrl}/api/0/organizations/${encodeURIComponent(organizationSlug)}/issues/?query=${encodeURIComponent(UNRESOLVED_QUERY)}&limit=${PAGE_LIMIT}`;

  for (let page = 0; page < MAX_PAGES && nextUrl; page += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5_000);
    let response: Response;
    try {
      response = await fetchImpl(nextUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return { status: 'unavailable' };
    }

    const hitsHeader = response.headers.get('X-Hits');
    if (hitsHeader && page === 0) {
      const parsed = Number.parseInt(hitsHeader, 10);
      if (Number.isFinite(parsed) && parsed >= 0) {
        return {
          status: 'ready',
          adminUrl: readGlitchTipAdminUrl(),
          unresolvedIssues: parsed,
          unresolvedCountCapped: false,
        };
      }
    }

    const data = (await response.json()) as GlitchTipIssueListResponse;
    if (!Array.isArray(data)) {
      return { status: 'unavailable' };
    }

    unresolvedIssues += data.length;
    const linkNext = parseLinkHeaderNext(response.headers.get('Link'));
    if (!linkNext) {
      nextUrl = null;
      break;
    }
    nextUrl = linkNext.startsWith('http') ? linkNext : new URL(linkNext, baseUrl).href;
    if (page === MAX_PAGES - 1 && linkNext) {
      unresolvedCountCapped = true;
    }
  }

  return {
    status: 'ready',
    adminUrl: readGlitchTipAdminUrl(),
    unresolvedIssues,
    unresolvedCountCapped,
  };
}