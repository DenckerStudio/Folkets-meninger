import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SakNextStepCard } from './sak-next-step-card';

const markup = renderToStaticMarkup(createElement(SakNextStepCard, { sakId: '200310' }));
const discussion = markup.indexOf('href="/dashboard/sak/200310?fane=diskusjon"');
const explore = markup.indexOf('href="/dashboard/saker"');
assert.ok(discussion >= 0 && explore > discussion, 'discussion precedes leaving the issue');
assert.match(markup, /Les og diskuter saken/);
assert.match(markup, /min-h-11/);
assert.doesNotMatch(markup, /Kopier lenke|Del saken/, 'no duplicate share action');
console.log('sak-next-step-card.test.tsx: ok');
