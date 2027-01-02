import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildHurtigsporContentFromSingleSource } from '@/lib/admin/hurtigspor/content/single-source-build';
import {
  classifyRegjeringenPressText,
  buildRegjeringenSourceDocument,
  htmlToPlainArticleText,
} from '@/lib/admin/hurtigspor/parsers/regjeringen-rss';
import { publishingBlockedByShadowOrKill } from '@/lib/admin/hurtigspor/state-machine';
import { publishTickBlocked } from '@/lib/admin/hurtigspor/service-logic';

const FIXTURES = join(import.meta.dirname, 'fixtures');

function load(name: string): string {
  return readFileSync(join(FIXTURES, name), 'utf8');
}

const bevapningUrl =
  'https://www.regjeringen.no/no/aktuelt/lovfester-generell-bevapning-av-politiet/id3198626/';
const inndragningUrl =
  'https://www.regjeringen.no/no/aktuelt/mer-effektive-inndragningsregler-settes-i-kraft-fra-arsskiftet/id3198556/';
const handelsskikkUrl =
  'https://www.regjeringen.no/no/dokumenter/endringer-i-lov-om-god-handelsskikk-i-dagligvarekjeden-mv/id3197705/';

const detectedAt = '2026-12-30T08:00:00.000Z';

const bevapningHtml = load('bevapning-regjeringen-2026-12-30.html');
const bevapningExtracted = htmlToPlainArticleText(bevapningHtml);
assert.match(bevapningExtracted, /1\.?\s*januar\s+2027\s+lovfestes/i);
assert.doesNotMatch(bevapningExtracted, /Kommunal- og distriktsdepartementet Tema/);
assert.doesNotMatch(bevapningExtracted, /EØS/);
assert.doesNotMatch(bevapningExtracted, /Startlån/);

const bevapningBody = load('bevapning-regjeringen-2026-12-30.txt');
const bevapningFromPage = buildRegjeringenSourceDocument({
  title: 'Lovfester generell bevæpning av politiet',
  sourceUrl: bevapningUrl,
  bodyText: `${'Lovfester generell bevæpning av politiet'}\n\n${bevapningExtracted}`,
  publishedAtIso: '2026-12-30T07:43:00.000Z',
  detectedAtIso: detectedAt,
  eventKind: 'lov_ikrafttredelse',
});
const bevapningFromPageBuilt = buildHurtigsporContentFromSingleSource(bevapningFromPage);
assert.equal(bevapningFromPageBuilt.ok, true);

const bevapningKind = classifyRegjeringenPressText('Lovfester generell bevæpning av politiet', bevapningBody);
assert.equal(bevapningKind, 'lov_ikrafttredelse');
const bevapningDoc = buildRegjeringenSourceDocument({
  title: 'Lovfester generell bevæpning av politiet',
  sourceUrl: bevapningUrl,
  bodyText: bevapningBody,
  publishedAtIso: '2026-12-30T07:43:00.000Z',
  detectedAtIso: detectedAt,
  eventKind: bevapningKind!,
});
const bevapningBuilt = buildHurtigsporContentFromSingleSource(bevapningDoc);
assert.equal(bevapningBuilt.ok, true);
if (bevapningBuilt.ok) {
  assert.match(bevapningBuilt.content.blogBodyMd, /1\. januar 2027/i);
  assert.match(bevapningBuilt.content.blogBodyMd, /lovfestes/i);
  assert.doesNotMatch(bevapningBuilt.content.blogBodyMd, /har besluttet/i);
  assert.match(bevapningBuilt.content.blogBodyMd, /Justis- og beredskapsdepartementet/);
  const paraCount = bevapningBuilt.content.blogBodyMd.split('\n\n').filter((l) => !l.startsWith('Kilde:')).length;
  assert.ok(paraCount >= 2);
  assert.match(bevapningBuilt.content.xText, /folkets-meninger\.no\/blogg/);
  assert.match(bevapningBuilt.content.xText, /regjeringen\.no/);
}

const inndragningBody = load('inndragning-regjeringen-2026-12-28.txt');
const inndragningKind = classifyRegjeringenPressText(
  'Mer effektive inndragningsregler settes i kraft fra årsskiftet',
  inndragningBody,
);
assert.equal(inndragningKind, 'lov_ikrafttredelse');
const inndragningDoc = buildRegjeringenSourceDocument({
  title: 'Mer effektive inndragningsregler settes i kraft fra årsskiftet',
  sourceUrl: inndragningUrl,
  bodyText: inndragningBody,
  publishedAtIso: '2026-12-28T07:03:00.000Z',
  detectedAtIso: detectedAt,
  eventKind: inndragningKind!,
});
const inndragningBuilt = buildHurtigsporContentFromSingleSource(inndragningDoc);
assert.equal(inndragningBuilt.ok, false);

const handelsskikkBody = load('handelsskikk-delt-ikraft-2026.txt');
const handelsskikkKind = classifyRegjeringenPressText(
  'Endringer i lov om god handelsskikk i dagligvarekjeden mv.',
  handelsskikkBody,
);
assert.equal(handelsskikkKind, 'lov_ikrafttredelse');
const handelsskikkDoc = buildRegjeringenSourceDocument({
  title: 'Endringer i lov om god handelsskikk i dagligvarekjeden mv.',
  sourceUrl: handelsskikkUrl,
  bodyText: handelsskikkBody,
  publishedAtIso: null,
  detectedAtIso: detectedAt,
  eventKind: handelsskikkKind!,
});
const handelsskikkBuilt = buildHurtigsporContentFromSingleSource(handelsskikkDoc);
assert.equal(handelsskikkBuilt.ok, false);

assert.equal(
  publishingBlockedByShadowOrKill({ shadowMode: true, killSwitch: false }),
  true,
);

assert.equal(
  publishTickBlocked({
    settings: {
      shadowMode: false,
      killSwitch: false,
      holdMinutes: 15,
      dailyCap: 4,
      quietStartLocal: '23:00',
      quietEndLocal: '06:30',
      pollIntervalMinutes: 5,
      sourceAllowlist: ['regjeringen_rss'],
      lastDigestNotifiedOn: null,
    },
    stopRequested: true,
    nowMs: Date.parse('2026-12-30T12:00:00.000Z'),
    publishedTodayOslo: 0,
  }),
  'stop_requested',
);

console.log('lib/admin/hurtigspor/pipeline-fixtures.test.ts: ok');
if (bevapningBuilt.ok) {
  console.log('--- bevæpning blog ---\n', bevapningBuilt.content.blogBodyMd);
}