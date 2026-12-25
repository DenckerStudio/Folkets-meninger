import 'server-only';

import { getPublishedBlogPostBySlug } from '@/lib/blog/service';
import { classifyInsightContentPath } from '@/lib/admin/editorial-insight/path-filter';
import { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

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

async function fetchIssueTitles(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return new Map();
  const service = getServiceSupabase();
  const { data, error } = await service.from('stortinget_issues').select('id, title').in('id', ids);
  if (error) {
    logPostgrestError('[editorial-insight] issue titles', error);
    return new Map();
  }
  const map = new Map<string, string>();
  for (const row of data ?? []) {
    const id = typeof row.id === 'string' ? row.id : '';
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    if (id && title) map.set(id, title);
  }
  return map;
}

async function fetchGlossaryTerms(slugs: string[]): Promise<Map<string, string>> {
  if (!slugs.length || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return new Map();
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('political_glossary_terms')
    .select('slug, term')
    .in('slug', slugs);
  if (error) {
    logPostgrestError('[editorial-insight] glossary titles', error);
    return new Map();
  }
  const map = new Map<string, string>();
  for (const row of data ?? []) {
    const slug = typeof row.slug === 'string' ? row.slug : '';
    const term = typeof row.term === 'string' ? row.term.trim() : '';
    if (slug && term) map.set(slug.toLowerCase(), term);
  }
  return map;
}

export async function resolveInsightPageTitles(
  paths: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const issueIds: string[] = [];
  const glossarySlugs: string[] = [];
  const blogSlugs: string[] = [];

  for (const path of paths) {
    const kind = classifyInsightContentPath(path);
    if (!kind) continue;
    switch (kind) {
      case 'sak': {
        const id = issueIdFromSakPath(path);
        if (id) issueIds.push(id);
        break;
      }
      case 'begrep': {
        const slug = glossarySlug(path);
        if (slug) glossarySlugs.push(slug);
        break;
      }
      case 'blogg': {
        const slug = slugFromBlogPath(path);
        if (slug && !path.includes('/tema/')) blogSlugs.push(slug);
        break;
      }
      default:
        break;
    }
  }

  const [issues, glossary] = await Promise.all([
    fetchIssueTitles([...new Set(issueIds)]),
    fetchGlossaryTerms([...new Set(glossarySlugs)]),
  ]);

  for (const path of paths) {
    const kind = classifyInsightContentPath(path);
    if (!kind) continue;
    if (kind === 'sak') {
      const id = issueIdFromSakPath(path);
      if (id && issues.has(id)) {
        result.set(path, issues.get(id)!);
      }
    } else if (kind === 'begrep') {
      const slug = glossarySlug(path);
      if (slug && glossary.has(slug.toLowerCase())) {
        result.set(path, glossary.get(slug.toLowerCase())!);
      }
    } else if (kind === 'blogg') {
      const slug = slugFromBlogPath(path);
      if (slug) {
        try {
          const post = await getPublishedBlogPostBySlug(slug);
          if (post?.title?.trim()) {
            result.set(path, post.title.trim());
          }
        } catch {
          /* fallback */
        }
      }
    } else if (kind === 'politiker') {
      const id = politikerId(path);
      if (id) {
        result.set(path, `Politiker ${id}`);
      }
    } else if (kind === 'avstemning') {
      result.set(path, 'Avstemning');
    }
  }

  return result;
}

export { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';