import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OpinionHearingParticipation } from './opinion-hearing-participation';

const render = (hearing: Parameters<typeof OpinionHearingParticipation>[0]['hearing']) =>
  renderToStaticMarkup(createElement(OpinionHearingParticipation, { hearing }));
const hearing = { id: '123', title: 'Fiktiv høring', deadlineLabel: '1. februar', deadlineAt: '2027-02-01T12:00:00Z', open: true };
const open = render(hearing);
assert.match(open, /ikke en offisiell innsending/);
assert.match(open, /href="\/dashboard\/horinger\/123"/);
assert.match(open, /veien til offisielt innspill/);
assert.match(open, /stortinget\.no/);
assert.match(open, /min-h-11/);
const closed = render({ ...hearing, open: false });
assert.match(closed, /Ingen åpen innspillsfrist er bekreftet/);
assert.doesNotMatch(closed, /veien til offisielt innspill|Du kan selv sende/);
assert.match(closed, /Se høringsinformasjon/);
const missingDeadline = render({ ...hearing, deadlineAt: null });
assert.match(missingDeadline, /Ingen åpen innspillsfrist er bekreftet/);
assert.doesNotMatch(missingDeadline, /Du kan selv sende/);
const unknown = render(null);
assert.match(unknown, /fortsatt delta i diskusjonen/);
assert.doesNotMatch(unknown, /href=|Du kan selv sende/);
console.log('opinion-hearing-participation.test.tsx: ok');
