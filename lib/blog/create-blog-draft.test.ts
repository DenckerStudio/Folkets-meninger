import assert from 'node:assert/strict';
import { buildBriefBodyMarkdownFromOutput } from '@/lib/admin/research/topic-blog-draft-body';
import { buildResearchTopicBlogDraftWithEditorial } from '@/lib/blog/create-blog-draft';
import { createBlogDraft } from '@/lib/blog/service';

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

  const built = await buildResearchTopicBlogDraftWithEditorial({
    requestId: '22222222-2222-4222-8222-222222222222',
    topicId: '33333333-3333-4333-8333-333333333333',
    output: briefOutput,
    fetchImpl: async () => new Response(JSON.stringify({ results: [] }), { status: 200 }),
    editorial: {
      editorialMarkdown: editorialBody,
      title: 'Redaksjonell tittel',
      excerpt: 'Kort utdrag',
      body_md: editorialBody.trim(),
      parsedSources: [{ label: 'NRK', url: 'https://www.nrk.no/test' }],
    },
  });
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.match(built.input.body_md, new RegExp(editorialMarker));
    assert.doesNotMatch(built.input.body_md, /^## Dagens regler/m);
    assert.equal(built.input.ai?.model_family, 'n8n-editorial');
    assert.equal(built.input.title, 'Redaksjonell tittel');
    assert.equal(built.input.excerpt, 'Kort utdrag');
    assert.equal(built.input.sources?.length, 1);
  }

  restoreEnv();
  console.log('lib/blog/create-blog-draft.test.ts ok');
})().catch((error) => {
  restoreEnv();
  console.error(error);
  process.exit(1);
});
