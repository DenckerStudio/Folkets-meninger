import assert from 'node:assert/strict';
import {
  buildFeedbinSubscribeUrl,
  buildFeedlySubscribeUrl,
  buildInoreaderSubscribeUrl,
  buildSlackFeedSubscribeCommand,
  defaultRssFeedForPath,
  rssFeedAbsoluteUrl,
  rssFeedProtocolUrl,
  sakerRssPath,
} from '@/lib/rss/feeds';
import { blogRssPath } from '@/lib/blog/urls';
import { routes } from '@/lib/routes';

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;

process.env.NEXT_PUBLIC_APP_URL = 'https://www.folkets-meninger.no';

try {
  const blogFeed = rssFeedAbsoluteUrl('blogg');
  assert.equal(blogFeed, `https://www.folkets-meninger.no${blogRssPath()}`);
  assert.equal(sakerRssPath(), '/saker/rss.xml');
  assert.equal(rssFeedAbsoluteUrl('saker'), `https://www.folkets-meninger.no/saker/rss.xml`);

  assert.equal(
    rssFeedProtocolUrl(blogFeed),
    'feed://www.folkets-meninger.no/blogg/rss.xml',
  );

  const encoded = encodeURIComponent(blogFeed);
  assert.equal(buildFeedlySubscribeUrl(blogFeed), `https://feedly.com/i/subscription/feed/${encoded}`);
  assert.equal(
    buildInoreaderSubscribeUrl(blogFeed),
    `https://www.inoreader.com/?add_feed=${encoded}`,
  );
  assert.equal(buildFeedbinSubscribeUrl(blogFeed), `https://feedbin.com/?subscribe=${encoded}`);
  assert.equal(
    buildSlackFeedSubscribeCommand(blogFeed),
    `/feed subscribe ${blogFeed}`,
  );

  assert.equal(defaultRssFeedForPath(routes.blogg), 'blogg');
  assert.equal(defaultRssFeedForPath(`${routes.saker}/foo`), 'saker');
  assert.equal(defaultRssFeedForPath('/saker/rss.xml'), 'saker');
} finally {
  if (ORIGINAL_APP_URL === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
  }
}