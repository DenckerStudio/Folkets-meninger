import assert from 'node:assert/strict';
import {
  buildCategoryAlertBody,
  buildLabelAlertBody,
  prepareDigestForUser,
} from './enrichment';

const plus = {
  subscription_tier: 'stemme_plus',
  subscription_status: 'active',
  subscription_period_end: '2099-01-01T00:00:00.000Z',
};

const free = { subscription_tier: 'free' };

const prevFmPaused = process.env.FM_STEMME_PLUS_PAUSED;
const prevPublicPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;

function setStemmePlusPaused(paused: boolean) {
  const value = paused ? '1' : '0';
  process.env.FM_STEMME_PLUS_PAUSED = value;
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = value;
}

const sampleItems = Array.from({ length: 8 }, (_, i) => ({
  title: `Sak ${i}`,
  body: 'Detalj',
  createdAt: `2026-01-0${i + 1}T10:00:00.000Z`,
  channel: i % 2 === 0 ? 'categories' : 'labels',
})) as Array<{
  title: string;
  body: string;
  createdAt: string;
  channel: string;
}>;

assert.match(
  buildCategoryAlertBody({ title: 'Sak A', category: 'Helse', status: 'Under behandling' }, true),
  /Komitéområde: Helse/,
);
assert.equal(buildCategoryAlertBody({ title: 'Sak A', category: 'Helse' }, false), 'Sak A');

assert.match(buildLabelAlertBody('Sak B', ['klima', 'skatt'], true), /klima, skatt/);
assert.equal(buildLabelAlertBody('Sak B', ['klima'], false), 'Sak B');

// Stemme+ aktivt: gratis brukere får ukentlig smakebit i digest-e-post.
setStemmePlusPaused(false);
const teaser = prepareDigestForUser(sampleItems, free);
assert.equal(teaser.isTeaser, true);
assert.equal(teaser.items.length, 5);
assert.equal(teaser.groupedByChannel.length, 0);

// Produktet pauset: innloggede får full digest-format (samtykke kreves fortsatt for e-post).
setStemmePlusPaused(true);
const pausedFreeFull = prepareDigestForUser(sampleItems, free);
assert.equal(pausedFreeFull.isTeaser, false);
assert.equal(pausedFreeFull.items.length, 8);
assert.equal(pausedFreeFull.groupedByChannel.length, 2);
assert.equal(pausedFreeFull.groupedByChannel[0]?.items[0]?.body, 'Detalj');

const full = prepareDigestForUser(
  [
    {
      title: 'Sak 1',
      body: 'Detalj',
      createdAt: '2026-01-01T10:00:00.000Z',
      channel: 'categories',
    },
    {
      title: 'Sak 2',
      body: 'Mer',
      createdAt: '2026-01-02T10:00:00.000Z',
      channel: 'labels',
    },
  ],
  plus,
);
assert.equal(full.isTeaser, false);
assert.equal(full.groupedByChannel.length, 2);
assert.equal(full.groupedByChannel[0]?.items[0]?.body, 'Detalj');

if (prevFmPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevFmPaused;
}
if (prevPublicPaused === undefined) {
  delete process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
} else {
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = prevPublicPaused;
}

console.log('notifications/enrichment.test.ts: ok');