import assert from 'node:assert/strict';
import {
  createInMemoryNewsletterDraftRepo,
  seedInMemoryNewsletterRow,
} from '@/lib/admin/publishing-studio/newsletter-draft-inmemory-repo';
import {
  foldHoldingBlogItemsIntoWeeklyContent,
  ingestWeeklyNewsletterFromOpsWithRepo,
} from '@/lib/admin/publishing-studio/newsletter-weekly-ingest';
import { parseNewsletterRow } from '@/lib/admin/publishing-studio/service';

const shortLink = 'https://lenke.heyklever.app/skatt';
const longLink = 'https://www.folkets-meninger.no/blogg/skatt';
const holdingId = '11111111-1111-4111-8111-111111111111';

const minBody =
  '<section><p>Ukentlig HTML med nok tegn til å passere validering i ingest-testene.</p></section>';

assert.equal(
  foldHoldingBlogItemsIntoWeeklyContent({
    bodyHtml: `<a href="${shortLink}">Les mer</a>`,
    weeklySources: { blog_urls: [shortLink, longLink], windowLabel: 'uke 1' },
    itemsRaw: [],
    extraHoldingItemsRaw: [
      {
        id: 'blog:skatt',
        kind: 'blog',
        title: 'Skatt i 2027',
        url: longLink,
      },
    ],
  }).bodyHtml.match(/blog:skatt/g)?.length ?? 0,
  0,
);

const repo = createInMemoryNewsletterDraftRepo(parseNewsletterRow);

seedInMemoryNewsletterRow(repo, {
  id: holdingId,
  generation_fingerprint: 'blog_approval_newsletter_week:2026-W01',
  workflow_status: 'til_godkjenning',
  updated_at: '2026-01-02T12:00:00.000Z',
  items: [
    {
      id: 'blog:skatt',
      kind: 'blog',
      title: 'Skatt i 2027',
      url: longLink,
    },
  ],
});

let holdingRow = repo.rows.get(holdingId)!;

const ingestBase = {
  name: 'Ukentlig n8n',
  subject: 'Ukens oppdatering',
  preheader: 'Kort',
  bodyHtml: `<a href="${shortLink}">Les mer</a>${minBody}`,
  weeklySources: { blog_urls: [shortLink, longLink], windowLabel: 'uke 1' },
  internalFactReceipt: {},
  weekKey: '2026-W01',
};

async function run(): Promise<void> {
  const result = await ingestWeeklyNewsletterFromOpsWithRepo(repo, ingestBase, {
    onAfterWeeklySaved() {
      holdingRow = repo.rows.get(holdingId)!;
      holdingRow.items = [
        ...(holdingRow.items as object[]),
        {
          id: 'blog:ny',
          kind: 'blog',
          title: 'Ny sak',
          url: 'https://www.folkets-meninger.no/blogg/ny',
        },
      ];
      holdingRow.updated_at = '2026-01-02T12:00:01.000Z';
      repo.rows.set(holdingId, holdingRow);
    },
  });

  assert.equal(result.status, 'created');
  if (result.status !== 'created') return;
  assert.ok(result.draft.storedWeeklyBlogUrls.includes(longLink));

  const settledHolding = repo.rows.get(holdingId);
  assert.ok(settledHolding);
  assert.equal(settledHolding?.workflow_status, 'til_godkjenning');
  const remaining = settledHolding?.items as Array<{ id: string }>;
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0]?.id, 'blog:ny');

  const weekly = repo.rows.get(result.draft.id);
  assert.ok(weekly);
  assert.equal((weekly?.items as unknown[]).length, 0);
}

run()
  .then(() => {
    console.log('lib/admin/publishing-studio/newsletter-weekly-ingest.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });