import assert from 'node:assert/strict';
import { groupInsightThemesDeterministic } from '@/lib/admin/editorial-insight/theme-grouping';

const themes = groupInsightThemesDeterministic({
  pages: [
    {
      id: 'p1',
      path: '/blogg/klima',
      label: 'Klima i Stortinget',
      views: 20,
      sources: ['umami'],
      gap: { hasGap: true, summary: 'Mangler blogg', reasons: ['x'] },
      draftEligible: true,
    },
  ],
  searchKeywords: [{ keyword: 'klima', hits: 5 }],
  readerSignals: [],
});

assert.ok(themes.length >= 1);
assert.equal(themes[0]?.groupedBy, 'deterministic');

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/admin/editorial-insight/theme-grouping.ts'), 'utf8');
assert.match(src, /resolveAiThemeFromBaseline/);

console.log('lib/admin/editorial-insight/theme-grouping.test.ts: ok');