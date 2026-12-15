import { routes } from '@/lib/routes';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { getStortingetHoringPageUrl } from '@/lib/stortinget-hearing-export';
import { getStortingetSakUrl } from '@/lib/stortinget-horinger';

export type ResolvedPublicKildeLink = {
  href: string;
  external: boolean;
};

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isStortingetIssueId(issueId: string): boolean {
  return /^\d+$/.test(issueId);
}

/** Bygg klikkbar kilde-URL: lagret URL, Stortinget/regjeringen, ellers saken i appen. */
export function resolvePublicKildeLink(input: {
  issueId?: string | null;
  hearingId?: string | null;
  storedUrl?: string | null;
}): ResolvedPublicKildeLink | null {
  const stored = input.storedUrl?.trim();
  if (stored && isHttpUrl(stored)) {
    let external = true;
    try {
      const host = new URL(stored).hostname.toLowerCase();
      external = !host.endsWith('folkets-meninger.no');
    } catch {
      external = true;
    }
    return { href: stored, external };
  }

  const hearingId = input.hearingId?.trim();
  if (hearingId) {
    return { href: getStortingetHoringPageUrl(hearingId), external: true };
  }

  const issueId = input.issueId?.trim();
  if (!issueId) return null;

  if (isResearchTopicDedicatedIssueId(issueId)) {
    return { href: routes.sak(issueId), external: false };
  }

  if (isStortingetIssueId(issueId)) {
    return { href: getStortingetSakUrl(issueId), external: true };
  }

  return { href: routes.sak(issueId), external: false };
}