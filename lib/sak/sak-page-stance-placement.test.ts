import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SAK_STANCE_SECTION_ANCHOR_ID,
  sakStanceSectionHeadingId,
} from '@/lib/sak/anchors';
import { scrollToSakStanceSection } from '@/lib/sak/scroll-to-sak-stance';

const pageSrc = readFileSync(join(process.cwd(), 'app/dashboard/sak/[id]/page.tsx'), 'utf8');
const deferredSrc = readFileSync(
  join(process.cwd(), 'app/dashboard/sak/[id]/sak-page-deferred.tsx'),
  'utf8',
);
const actionsSrc = readFileSync(join(process.cwd(), 'components/sak/sak-page-actions.tsx'), 'utf8');
const stanceSrc = readFileSync(join(process.cwd(), 'app/dashboard/sak/[id]/stance-section.tsx'), 'utf8');

const h1Index = pageSrc.indexOf('id="sak-tittel"');
const kortFortaltIndex = pageSrc.indexOf('<SakKortFortalt');
const stanceIndex = pageSrc.indexOf('<StanceSection');
const statusIndex = pageSrc.indexOf('<SakStatusCard');
const officialTitleIndex = pageSrc.indexOf('id="sak-offisiell-tittel"');
assert.ok(h1Index >= 0, 'page.tsx skal rendre sak-tittel');
assert.ok(kortFortaltIndex >= 0, 'page.tsx skal rendre SakKortFortalt');
assert.ok(stanceIndex >= 0, 'page.tsx skal rendre StanceSection');
assert.ok(
  h1Index < stanceIndex,
  'Sakstittel skal komme før meningshandlingen',
);
assert.ok(
  statusIndex > h1Index && officialTitleIndex > h1Index &&
    statusIndex < stanceIndex && officialTitleIndex < stanceIndex && kortFortaltIndex < stanceIndex,
  'Offisiell tittel, status og Kort fortalt skal komme før meningshandlingen',
);

assert.match(pageSrc, /vedtakText=\{sak.status === 'closed'/, 'Ikke presenter vedtak for en åpen sak');
assert.match(pageSrc, /vedtakLabel=\{statusHighlight\?\.outcomeKind === 'unknown'/, 'Ukjent utfall får nøytral kildeetikett');
assert.doesNotMatch(deferredSrc, /<StanceSection/, 'Deferred skal ikke lenger rendre StanceSection');

assert.match(
  actionsSrc,
  /scrollToSakStanceSection/,
  'SakPageActions skal scrolle til holdningskortet',
);
assert.match(stanceSrc, /id=\{SAK_STANCE_SECTION_ANCHOR_ID\}/, 'stance-section skal ha anker-id');
assert.doesNotMatch(stanceSrc, /SakDelBar/, 'stance-section skal ikke ha innebygde Del-kontroller');
assert.match(actionsSrc, /ShareTrigger/, 'SakPageActions skal ha én del-trigger øverst på siden');
assert.match(stanceSrc, /SakStanceInlineComparison/, 'stance-section skal vise sammenligning etter stemme');
assert.match(stanceSrc, /SakTrialStanceSaveCta/, 'stance-section skal vise lagre-prøvestemme CTA');
assert.match(stanceSrc, /writeTrialStance/, 'stance-section skal lagre prøvestemme lokalt');
assert.match(
  stanceSrc,
  new RegExp(`id=\\{sakStanceSectionHeadingId\\(\\)\\}`),
  'overskriften skal ha fokusmål-id',
);

type ScrollCall = { behavior?: ScrollBehavior; block?: ScrollLogicalPosition };
type FakeHeading = {
  id: string;
  focus: (options?: { preventScroll?: boolean }) => void;
};
type FakeSection = {
  id: string;
  scrollIntoView: (options?: ScrollCall) => void;
};

const scrollCalls: ScrollCall[] = [];
let focusCalled = false;

const heading: FakeHeading = {
  id: sakStanceSectionHeadingId(),
  focus: () => {
    focusCalled = true;
  },
};
const section: FakeSection = {
  id: SAK_STANCE_SECTION_ANCHOR_ID,
  scrollIntoView: (options) => {
    scrollCalls.push(options ?? {});
  },
};

const doc = {
  getElementById: (id: string) => {
    if (id === sakStanceSectionHeadingId()) return heading;
    if (id === SAK_STANCE_SECTION_ANCHOR_ID) return section;
    return null;
  },
};

assert.equal(scrollToSakStanceSection(doc, { prefersReducedMotion: false }), true);
assert.deepEqual(scrollCalls[0], { behavior: 'smooth', block: 'start' });
assert.equal(focusCalled, true);

scrollCalls.length = 0;
focusCalled = false;
assert.equal(scrollToSakStanceSection(doc, { prefersReducedMotion: true }), true);
assert.deepEqual(scrollCalls[0], { behavior: 'auto', block: 'start' });

console.log('lib/sak/sak-page-stance-placement.test.ts: ok');