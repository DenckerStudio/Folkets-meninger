import { classifyInsightContentPath } from '@/lib/admin/editorial-insight/path-filter';

function slugFromBlogPath(path: string): string | null {
  const match = /^\/blogg\/([^/]+)/i.exec(path);
  if (!match?.[1]) return null;
  return decodeURIComponent(match[1]);
}

function issueIdFromSakPath(path: string): string | null {
  const match = /\/(?:sak|saker)\/([^/]+)/i.exec(path);
  return match?.[1]?.trim() ?? null;
}

function glossarySlug(path: string): string | null {
  const match = /^\/begreper\/([^/]+)/i.exec(path);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function politikerId(path: string): string | null {
  const match = /^\/dashboard\/politikere\/([^/]+)/i.exec(path);
  return match?.[1]?.trim() ?? null;
}

export function fallbackInsightLabel(path: string): string | null {
  const kind = classifyInsightContentPath(path);
  if (!kind) return null;
  switch (kind) {
    case 'blogg': {
      const slug = slugFromBlogPath(path);
      return slug ? slug.replace(/-/g, ' ') : null;
    }
    case 'sak': {
      const id = issueIdFromSakPath(path);
      return id ? `Stortingssak ${id}` : null;
    }
    case 'begrep': {
      const slug = glossarySlug(path);
      return slug ? slug.replace(/-/g, ' ') : null;
    }
    case 'politiker': {
      const id = politikerId(path);
      return id ? `Politiker ${id}` : null;
    }
    case 'avstemning':
      return 'Avstemning';
    default:
      return null;
  }
}