import assert from 'node:assert/strict';
import {
  buildSakNextStepActions,
  resolveOptionalSakNextSteps,
  sakHasDecidedOutcome,
  SAK_FOLK_VS_STORTINGET_ANCHOR_ID,
} from './sak-next-step';
import { SAK_OVERSIKT_RELATERT_ANCHOR_ID } from './sak-oversikt-related-toc';

const baseHints = {
  isDedicatedResearchSak: false,
  outcomeKind: 'pending' as const,
  hasPartyStances: false,
  similarPreview: [] as { id: string; title: string }[],
};

assert.deepEqual(resolveOptionalSakNextSteps(baseHints), []);

assert.deepEqual(
  resolveOptionalSakNextSteps({
    ...baseHints,
    similarPreview: [{ id: '102', title: 'Annen sak' }],
  }),
  ['similar-section'],
);

assert.deepEqual(
  resolveOptionalSakNextSteps({
    ...baseHints,
    outcomeKind: 'adopted',
    hasPartyStances: true,
  }),
  ['party-votes'],
);

assert.equal(
  resolveOptionalSakNextSteps({
    ...baseHints,
    outcomeKind: 'adopted',
    hasPartyStances: true,
    isDedicatedResearchSak: true,
  }).length,
  0,
  'research-saker uten lignende/parti-steg',
);

assert.equal(sakHasDecidedOutcome('rejected'), true);
assert.equal(sakHasDecidedOutcome('unknown'), false);

const actions = buildSakNextStepActions(
  {
    ...baseHints,
    similarPreview: [
      { id: '201', title: 'Sak A' },
      { id: '202', title: 'Sak B' },
    ],
    outcomeKind: 'rejected',
    hasPartyStances: true,
  },
  '103102',
);

assert.equal(actions[0]?.kind, 'share');
assert.equal(actions[1]?.kind, 'explore');
const similarSection = actions.find((a) => a.kind === 'similar-section');
assert.ok(similarSection && similarSection.kind === 'similar-section');
assert.match(similarSection.href, new RegExp(`#${SAK_OVERSIKT_RELATERT_ANCHOR_ID}$`));

const party = actions.find((a) => a.kind === 'party-votes');
assert.ok(party && party.kind === 'party-votes');
assert.match(party.href, new RegExp(`fane=stortinget#${SAK_FOLK_VS_STORTINGET_ANCHOR_ID}$`));

const similarItems = actions.filter((a) => a.kind === 'similar-item');
assert.equal(similarItems.length, 2);

console.log('lib/sak/sak-next-step.test.ts: ok');