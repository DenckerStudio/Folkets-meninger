import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { shouldShowAboutSuggestionsEmptyState } from '@/lib/admin/about-blog-panels';

assert.equal(
  shouldShowAboutSuggestionsEmptyState({
    loading: false,
    hasError: true,
    tableMessage: false,
    suggestionCount: 0,
  }),
  false,
);
assert.equal(
  shouldShowAboutSuggestionsEmptyState({
    loading: true,
    hasError: false,
    tableMessage: false,
    suggestionCount: 0,
  }),
  false,
);
assert.equal(
  shouldShowAboutSuggestionsEmptyState({
    loading: false,
    hasError: false,
    tableMessage: false,
    suggestionCount: 0,
  }),
  true,
);

const suggestionsPanel = readFileSync(
  join(process.cwd(), 'components/admin/about-blog-suggestions-panel.tsx'),
  'utf8',
);
assert.match(suggestionsPanel, /shouldShowAboutSuggestionsEmptyState/);
assert.match(suggestionsPanel, /hasError: Boolean\(error\)/);
assert.match(suggestionsPanel, /role="status"/);
assert.match(suggestionsPanel, /focus-visible:ring-ring/);
assert.match(suggestionsPanel, /setError\(''\)/);
assert.match(suggestionsPanel, /Prøv igjen/);
assert.doesNotMatch(suggestionsPanel, /about-draft/);
assert.doesNotMatch(suggestionsPanel, /Lag utkast/);

const adminPanels = readFileSync(
  join(process.cwd(), 'components/admin/about-blog-admin-panels.tsx'),
  'utf8',
);
assert.match(adminPanels, /AboutBlogSuggestionsPanel/);
assert.doesNotMatch(adminPanels, /AboutBlogPendingPanel/);
assert.match(adminPanels, /godkjenningHref\('om-folkets-meninger'\)/);
assert.doesNotMatch(adminPanels, /about-blog-draft-panel/);

const pendingPanel = readFileSync(
  join(process.cwd(), 'components/admin/about-blog-pending-panel.tsx'),
  'utf8',
);
assert.match(pendingPanel, /about-pending/);
assert.match(pendingPanel, /Publiser/);
assert.match(pendingPanel, /Forkast/);

console.log('lib/admin/about-blog-panels.test.ts: ok');