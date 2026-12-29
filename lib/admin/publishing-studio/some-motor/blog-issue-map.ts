import fs from 'node:fs/promises';
import path from 'node:path';
import { listPublishedBlogPosts } from '@/lib/blog/service';

const SLUG_FM_RE = /^slug:\s*['"]?([^'"\n]+)['"]?\s*$/im;
const SLUG_KV_RE = /^slug=([^\s]+)/im;
const RELATED_SAK_RE = /^related_sak(?:_ids)?:\s*\[?\s*['"]?(\d{4,})['"]?/im;
const DASHBOARD_SAK_RE = /\/dashboard\/sak\/(\d{4,})/g;
const SLUG_TAIL_ISSUE_RE = /-(\d{5,6})$/;

export async function buildBlogSlugToIssueIdFromCmsDir(cmsDir: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let files: string[];
  try {
    files = await fs.readdir(cmsDir);
  } catch {
    return out;
  }
  for (const file of files) {
    if (!file.endsWith('.md')) continue;
    const text = await fs.readFile(path.join(cmsDir, file), 'utf8');
    const slugMatch = SLUG_FM_RE.exec(text) ?? SLUG_KV_RE.exec(text);
    const issueMatch = RELATED_SAK_RE.exec(text);
    const slug = slugMatch?.[1]?.trim() ?? file.replace(/\.md$/, '');
    let issueId = issueMatch?.[1]?.trim() ?? '';
    if (!issueId) {
      const tail = SLUG_TAIL_ISSUE_RE.exec(slug);
      if (tail?.[1]) issueId = tail[1];
    }
    if (!issueId) {
      const dash = DASHBOARD_SAK_RE.exec(text);
      if (dash?.[1]) issueId = dash[1];
    }
    if (slug && issueId) out.set(slug, issueId);
  }
  return out;
}

export async function buildBlogSlugToIssueIdMap(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const posts = await listPublishedBlogPosts(200).catch(() => []);
  for (const post of posts) {
    const slug = post.slug?.trim();
    const issueId = post.related_sak_ids?.[0]?.trim();
    if (slug && issueId && /^\d{4,}$/.test(issueId)) {
      out.set(slug, issueId);
    }
  }
  return out;
}