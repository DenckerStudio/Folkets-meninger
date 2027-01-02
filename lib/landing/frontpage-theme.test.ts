import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseHTML } from 'linkedom';
import { FrontpageThemeChooser } from '@/components/frontpage/frontpage-theme-chooser';
import { LandingAggregateNotice } from '@/components/trust/landing-aggregate-notice';
import { PollVoteProgress } from '@/components/polls/poll-vote-progress';

Object.assign(globalThis, { React });

const chooser = parseHTML(renderToStaticMarkup(React.createElement(FrontpageThemeChooser))).document;
const select = chooser.querySelector('select')!;
const label = chooser.querySelector('label')!;
assert.equal(label.textContent?.trim(), 'Tema');
assert.equal(label.getAttribute('for'), select.getAttribute('id'));
assert.deepEqual(Array.from(select.querySelectorAll('option')).map((option) => [option.getAttribute('value'), option.textContent]), [
  ['light', 'Lys'], ['dark', 'Mørk'], ['system', 'System'],
]);
assert.equal(select.querySelector('option[selected]')?.getAttribute('value'), 'system');
assert.match(select.className, /min-h-11/);
assert.match(select.className, /focus-visible:ring-ring/);

const notice = renderToStaticMarkup(React.createElement(LandingAggregateNotice, { count: 5 }));
assert.match(notice, /text-muted-foreground/);
assert.match(notice, /text-brand/);
assert.match(notice, /ikke representativt for hele befolkningen/);
assert.doesNotMatch(notice, /#001433|#00205b/);

const progress = renderToStaticMarkup(React.createElement(PollVoteProgress, { total: 1, votingOpen: true, tone: 'hero' }));
assert.match(progress, /text-muted-foreground/);
assert.match(progress, /bg-brand/);
assert.match(progress, /bg-muted/);
assert.doesNotMatch(progress, /#001433|#00205b/);

console.log('landing/frontpage-theme.test.ts: ok');
