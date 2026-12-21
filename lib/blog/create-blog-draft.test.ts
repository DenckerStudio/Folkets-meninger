import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildBriefBodyMarkdownFromOutput } from '@/lib/admin/research/topic-blog-draft-body';
import { createBlogDraft } from '@/lib/blog/service';
import { validateEditorialBlogDraftInput } from '@/lib/blog/validate-editorial-blog-draft';

const envSnapshot = {
  CMS_URL: process.env.CMS_URL,
  CMS_API_KEY: process.env.CMS_API_KEY,
  CMS_AGENT_API_KEY: process.env.CMS_AGENT_API_KEY,
};

function restoreEnv() {
  for (const [key, value] of Object.entries(envSnapshot)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

void (async () => {
  process.env.CMS_URL = 'https://cms.example.test';
  delete process.env.CMS_API_KEY;
  delete process.env.CMS_AGENT_API_KEY;

  const missingKey = await createBlogDraft({
    slug: 'test-slug',
    title: 'T',
    excerpt: 'E',
    body_md: 'body',
  });
  assert.equal(missingKey.ok, false);
  if (!missingKey.ok) {
    assert.equal(missingKey.status, 503);
    assert.match(missingKey.error, /CMS_API_KEY/);
  }

  const editorialMarker = 'UNIK_N8N_EDITORIAL_MARKOR_12345';
  const editorialBody = `## Bakgrunn\n\n${Array.from({ length: 155 }, (_, i) => `avsnitt${i}`).join(' ')} ${editorialMarker}`;
  const briefOutput = {
    topic_title: 'Formueskatt i Norge',
    generated_at: '2026-12-21T08:00:00.000Z',
    current_rules: { items: ['Regel A'], note: 'ok' },
    party_proposals: { items: ['Forslag B'], note: 'ok' },
    media_coverage: { items: ['Medie C'], note: 'ok' },
    polls: { items: [], note: 'ingen funnet' },
    sources: { items: [], note: 'ingen funnet' },
  };
  const briefFallback = buildBriefBodyMarkdownFromOutput(briefOutput, true);
  assert.doesNotMatch(briefFallback, new RegExp(editorialMarker));

  const validated = validateEditorialBlogDraftInput({
    editorialMarkdown: editorialBody,
    title: 'Redaksjonell tittel',
  });
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.match(validated.body_md, new RegExp(editorialMarker));
    assert.doesNotMatch(validated.body_md, /^## Dagens regler/m);
  }

  const createSrc = readFileSync(join(process.cwd(), 'lib/blog/create-blog-draft.ts'), 'utf-8');
  assert.match(createSrc, /model_family: 'n8n-editorial'/);
  assert.match(createSrc, /generated_at: new Date\(\)\.toISOString\(\)/);
  const editorialFn =
    createSrc.split('export async function buildResearchTopicBlogDraftWithEditorial')[1]?.split(
      'export async function buildResearchTopicBlogDraftWithSources',
    )[0] ?? '';
  assert.doesNotMatch(editorialFn, /buildBriefBodyMarkdownFromOutput/);
  assert.match(editorialFn, /submittedSourcesProvided/);

  restoreEnv();
  console.log('lib/blog/create-blog-draft.test.ts ok');
})().catch((error) => {
  restoreEnv();
  console.error(error);
  process.exit(1);
});
