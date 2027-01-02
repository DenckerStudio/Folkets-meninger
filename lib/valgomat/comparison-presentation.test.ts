import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ValgomatResultsView } from '@/components/valgomat/valgomat-client';
import type { ValgomatPayload } from './types';

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const data: ValgomatPayload = {
  stance_count: 8, party_alignment_available: true, comparable_issue_count: 8, hjertesaker: [],
  partisamsvar: [
    { party_code: 'demo-a', party_name: 'Eksempelparti A', matching: 6, comparable: 8, agreement_percent: 75, small_sample: false, issues: [] },
    { party_code: 'demo-b', party_name: 'Eksempelparti B', matching: 1, comparable: 2, agreement_percent: null, small_sample: true, issues: [] },
  ],
};
const html = renderToStaticMarkup(React.createElement(ValgomatResultsView, { data, initialTab: 'partisamsvar' }));
assert.match(html, /role="tablist"/);
assert.equal((html.match(/role="tab"/g) ?? []).length, 2);
assert.match(html, /border-brand text-brand/);
assert.match(html, /75 %/);
assert.match(html, /6 av 8 saker stemmer overens/);
assert.match(html, /width:75%/);
assert.match(html, /Lite grunnlag/);
assert.doesNotMatch(html, /width:50%/);
assert.match(html, /ikke en anbefaling/);
const compare = readFileSync('components/sammenlign/sammenlign-client.tsx', 'utf8');
assert.match(compare, /sectionTabTriggerClassName\(mode === 'partier'\)/);
assert.match(compare, /response\?\.key === comparisonKey/);
assert.match(compare, /return \(\) => controller\.abort\(\)/);
assert.match(compare, /aria-pressed=\{active\}/);
assert.match(compare, /Ingen sammenligningsdata/);
console.log('comparison-presentation.test.ts: ok');
