import { buildBlogSomeBundle, plainExcerptFromBlogMarkdown } from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import {
  buildBlogSlugToIssueIdFromCmsDir,
  buildBlogSlugToIssueIdMap,
  parseBlogSlugFromCmsExport,
  parseIssueIdFromCmsExport,
} from '@/lib/admin/publishing-studio/some-motor/blog-issue-map';
import { extractIssueIdFromDraft } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import fs from 'node:fs/promises';
import path from 'node:path';

export type SomeDraftQualityEnvironment = {
  blogSlugToIssueId: ReadonlyMap<string, string>;
  loadSourceCorpus: (draft: SomeDraftRow) => Promise<string>;
};

function sourceCorpusFromCmsMarkdown(markdown: string): string {
  const title = /^#\s+(.+)/m.exec(markdown)?.[1]?.trim() ?? '';
  const plain = plainExcerptFromBlogMarkdown(markdown);
  const parts: string[] = [];
  if (title) parts.push(`Bloggtittel: ${title}`);
  if (plain) parts.push(`Artikkel (utdrag): ${plain}`);
  return parts.join('\n');
}

async function loadLocalCmsCorpusMaps(cmsDir: string): Promise<{
  corpusBySlug: Map<string, string>;
  blogSlugToIssueId: Map<string, string>;
}> {
  const corpusBySlug = new Map<string, string>();
  const blogSlugToIssueId = await buildBlogSlugToIssueIdFromCmsDir(cmsDir);
  let files: string[];
  try {
    files = await fs.readdir(cmsDir);
  } catch {
    return { corpusBySlug, blogSlugToIssueId };
  }
  for (const file of files) {
    if (!file.endsWith('.md')) continue;
    const markdown = await fs.readFile(path.join(cmsDir, file), 'utf8');
    const slug = parseBlogSlugFromCmsExport(markdown) ?? file.replace(/\.md$/, '');
    const issueId = parseIssueIdFromCmsExport(markdown, slug);
    if (slug) corpusBySlug.set(slug, sourceCorpusFromCmsMarkdown(markdown));
    if (slug && issueId) blogSlugToIssueId.set(slug, issueId);
  }
  return { corpusBySlug, blogSlugToIssueId };
}

async function enrichBlogCorpusWithSak(corpus: string, issueId: string | null): Promise<string> {
  if (!issueId) return corpus;
  const { buildCorpusMapForIssueIds } = await import(
    '@/lib/admin/publishing-studio/some-motor/issue-corpus'
  );
  const map = await buildCorpusMapForIssueIds([issueId]);
  const enriched = map.get(issueId);
  if (!enriched?.corpus) return corpus;
  return `${corpus}\n\n${enriched.corpus}`;
}

export async function createSomeDraftQualityEnvironment(options?: {
  cmsDir?: string;
}): Promise<SomeDraftQualityEnvironment> {
  const local = options?.cmsDir ? await loadLocalCmsCorpusMaps(options.cmsDir) : null;
  const blogSlugToIssueId = local?.blogSlugToIssueId ?? (await buildBlogSlugToIssueIdMap());

  const loadSourceCorpus = async (draft: SomeDraftRow): Promise<string> => {
    if (draft.relatedKind === 'blog' && draft.relatedId?.trim()) {
      const slug = draft.relatedId.trim();
      if (local?.corpusBySlug.has(slug)) {
        const issueId =
          blogSlugToIssueId.get(slug) ??
          extractIssueIdFromDraft(draft, blogSlugToIssueId) ??
          null;
        return enrichBlogCorpusWithSak(local.corpusBySlug.get(slug) ?? '', issueId);
      }
      const { getPublishedBlogPostBySlug } = await import('@/lib/blog/service');
      const post = await getPublishedBlogPostBySlug(slug).catch(() => null);
      if (post) {
        const bundle = buildBlogSomeBundle(post);
        if (bundle.ok) {
          const issueId = post.related_sak_ids?.[0] ?? blogSlugToIssueId.get(slug) ?? null;
          return enrichBlogCorpusWithSak(bundle.sourceCorpus, issueId ?? null);
        }
      }
    }

    const issueId =
      extractIssueIdFromDraft(draft, blogSlugToIssueId) ??
      (draft.relatedKind === 'sak' ? draft.relatedId?.trim() : null);
    if (issueId) {
      const { buildCorpusMapForIssueIds } = await import(
        '@/lib/admin/publishing-studio/some-motor/issue-corpus'
      );
      const map = await buildCorpusMapForIssueIds([issueId]);
      const row = map.get(issueId);
      if (row?.corpus?.trim()) return row.corpus;
    }

    const receipt = draft.internalFactReceipt ?? {};
    const stored =
      typeof receipt.sourceCorpus === 'string' ? receipt.sourceCorpus.trim() : '';
    if (stored.length > 120) return stored;

    return [draft.relatedTitle, draft.bodyText].filter(Boolean).join('\n\n');
  };

  return { blogSlugToIssueId, loadSourceCorpus };
}

/** Eval uten Payload: bygg miljø kun fra lokal CMS-mappe. */
export async function createSomeDraftQualityEnvironmentFromCmsDir(
  cmsDir: string,
): Promise<SomeDraftQualityEnvironment> {
  return createSomeDraftQualityEnvironment({ cmsDir });
}
