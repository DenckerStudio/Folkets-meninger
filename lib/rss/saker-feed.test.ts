import assert from 'node:assert/strict';
import { buildSakerRssFeed } from '@/lib/rss/saker-feed';
import type { SakListItem } from '@/lib/stortinget';

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;
process.env.NEXT_PUBLIC_APP_URL = 'https://www.folkets-meninger.no';

function makeSak(partial: Partial<SakListItem> & { id: string; title: string }): SakListItem {
  return {
    id: partial.id,
    title: partial.title,
    summary: partial.summary ?? 'Kort sammendrag.',
    category: partial.category ?? 'Energi',
    date: partial.date ?? '2026-01-01',
    lastUpdatedAt: partial.lastUpdatedAt,
    votes: partial.votes ?? { for: 0, against: 0, abstain: 0, total: 0 },
    status: partial.status ?? 'pending',
    sakKind: partial.sakKind ?? null,
    henvisning: partial.henvisning ?? null,
    dokumentgruppe: partial.dokumentgruppe ?? null,
    votingOpen: partial.votingOpen ?? false,
    votingDaysLeft: partial.votingDaysLeft ?? null,
  };
}

try {
  const xml = buildSakerRssFeed([
    makeSak({
      id: '1',
      title: 'Lov & <tegn> "fnutt"',
      summary: 'Beskrivelse med <html>',
      lastUpdatedAt: '2026-12-20T12:00:00.000Z',
    }),
    makeSak({
      id: '2',
      title: 'Eldre sak',
      lastUpdatedAt: '2026-12-01T12:00:00.000Z',
    }),
  ]);

  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<\?xml-stylesheet type="text\/xsl" href="\/rss\.xsl"\?>/);
  assert.match(xml, /xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom"/);
  assert.match(xml, /rel="self" type="application\/rss\+xml"/);
  assert.match(xml, /Lov &amp; &lt;tegn&gt; &quot;fnutt&quot;/);
  assert.match(xml, /Beskrivelse med &lt;html&gt;/);
  assert.doesNotMatch(xml, /service_role|SUPABASE|sk_live/);
  const firstItem = xml.indexOf('Lov &amp;');
  const secondItem = xml.indexOf('Eldre sak');
  assert.ok(firstItem > 0 && secondItem > firstItem, 'nyeste sak skal komme først');
} finally {
  if (ORIGINAL_APP_URL === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
  }
}