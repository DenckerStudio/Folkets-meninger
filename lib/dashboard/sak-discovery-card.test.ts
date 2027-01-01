import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SakDiscoveryCard } from '@/components/sak/sak-discovery-card';
import { InfoTooltip, nextInfoTooltipOpen } from '@/components/ui/info-tooltip';
import { routes } from '@/lib/routes';
import type { SakListItem } from '@/lib/stortinget';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const issue: SakListItem = {
  id: 'synthetic-case',
  title: 'Syntetisk sak med kilder',
  summary: 'Syntetisk sammendrag',
  status: 'pending',
  votes: { for: 0, against: 0, abstain: 0, total: 0 },
  category: 'Syntetisk kategori',
  date: '2026-01-01',
  sakKind: 'lovforslag',
  henvisning: 'Syntetisk dokument',
  dokumentgruppe: null,
  votingOpen: true,
  votingDaysLeft: null,
};
const html = renderToStaticMarkup(React.createElement(SakDiscoveryCard, {
  issue,
  labels: ['Syntetisk emne'],
}));
const links = html.match(/<a(?:\s[^>]+)?>[\s\S]*?<\/a>/g) ?? [];
assert.equal(links.length, 1, 'exactly one primary case link');
assert.match(links[0], new RegExp(`href="${routes.sak(issue.id)}"`));
for (const link of links) {
  assert.doesNotMatch(link.slice(link.indexOf('>') + 1), /<(?:button|input|select|textarea|summary|a)\b|role="button"|tabindex=/i);
}
assert.equal((html.match(/<button\b/g) ?? []).length, 1, 'status help is present exactly once');
assert.match(html, /aria-label="Hva betyr [^"]+\?"/);
assert.match(html, /role="tooltip"/);
assert.ok(html.indexOf('</button>') < html.indexOf('<a '), 'status help precedes and is outside the link');
assert.match(html, /min-h-11/);
assert.match(links[0], /Syntetisk sak med kilder/);
assert.match(links[0], /Syntetisk emne/);
assert.match(links[0], /Les saken og marker holdning/);

const closed = renderToStaticMarkup(React.createElement(SakDiscoveryCard, {
  issue: { ...issue, status: 'closed', votingOpen: false },
  labels: [],
  stance: 'enig',
}));
assert.match(closed, /Ferdigbehandlet/);
assert.match(closed, /Din holdning:/);
assert.doesNotMatch(closed.match(/<a(?:\s[^>]+)?>[\s\S]*?<\/a>/)?.[0] ?? '', /<button\b/);

// Existing mouse/keyboard click semantics (toggle) are unchanged.
assert.equal(nextInfoTooltipOpen(false, null), true);
assert.equal(nextInfoTooltipOpen(true, null), false);
// First touch/pen pointer-down occurred closed, then focus opened before click.
// It must stay open. A second tap from open must close.
assert.equal(nextInfoTooltipOpen(true, false), true);
assert.equal(nextInfoTooltipOpen(false, false), true);
assert.equal(nextInfoTooltipOpen(true, true), false);
assert.equal(nextInfoTooltipOpen(false, true), false);
const help = renderToStaticMarkup(React.createElement(InfoTooltip, { label: 'Syntetisk', description: 'Forklaring' }));
assert.match(help, /<button type="button"/);
assert.match(help, /aria-label="Hva betyr Syntetisk\?"/);
assert.match(help, /role="tooltip"/);

const explorer = readFileSync(join(process.cwd(), 'app/dashboard/saker/explore-client.tsx'), 'utf8');
assert.match(explorer, /innhentede saker/);
assert.match(explorer, /ikke en komplett sesjonsliste/);
assert.doesNotMatch(explorer, /STORTINGET_ACTIVE_SESSION_ID/);
assert.doesNotMatch(explorer, /Listen fra Stortinget er tom/);
console.log('sak-discovery-card.test.ts: ok');
