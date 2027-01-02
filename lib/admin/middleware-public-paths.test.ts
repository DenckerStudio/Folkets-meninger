import assert from 'node:assert/strict';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';

assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/publishing-studio/some-motor/generate'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/nyhetsbrev/weekly-generate'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/publishing-studio/some-motor/generate/extra'), false);

process.env.FM_PUBLISHING_STUDIO_E2E_SOME = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/publiseringsstudio-some'), true);
process.env.FM_PUBLISHING_STUDIO_E2E_FLOW = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/publiseringsstudio-flow'), true);
assert.equal(
  isFmAdminMiddlewarePublicPath('/api/e2e/publiseringsstudio-flow/weekly-newsletter/generate'),
  true,
);
delete process.env.FM_PUBLISHING_STUDIO_E2E_FLOW;
delete process.env.FM_PUBLISHING_STUDIO_E2E_SOME;
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/ord-vs-handling/ingest'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/internal/admin-notifications/notify'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/cron/godkjenning-queue-auto-archive'), true);

const prev = process.env.FM_PUBLISHING_STUDIO_E2E_PAGE;
process.env.FM_PUBLISHING_STUDIO_E2E_PAGE = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/publiseringsstudio-tabs'), true);
if (prev === undefined) delete process.env.FM_PUBLISHING_STUDIO_E2E_PAGE;
else process.env.FM_PUBLISHING_STUDIO_E2E_PAGE = prev;

const prevNav = process.env.FM_ADMIN_NAV_E2E;
process.env.FM_ADMIN_NAV_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-hub-nav'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-legacy-redirect'), true);
if (prevNav === undefined) delete process.env.FM_ADMIN_NAV_E2E;
else process.env.FM_ADMIN_NAV_E2E = prevNav;

const prevOversikt = process.env.FM_ADMIN_OVERSIKT_E2E;
process.env.FM_ADMIN_OVERSIKT_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-oversikt'), true);
if (prevOversikt === undefined) delete process.env.FM_ADMIN_OVERSIKT_E2E;
else process.env.FM_ADMIN_OVERSIKT_E2E = prevOversikt;

const prevFb = process.env.FM_FORMBRICKS_E2E;
process.env['FM_FORMBRICKS_E2E'] = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/formbricks'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/formbricks/godkjenning'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/formbricks/surveys'), true);
if (prevFb === undefined) delete process.env.FM_FORMBRICKS_E2E;
else process.env.FM_FORMBRICKS_E2E = prevFb;

const prevGq = process.env.FM_GODKJENNING_QUEUE_E2E;
process.env.FM_GODKJENNING_QUEUE_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/godkjenning-queue'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/godkjenning-queue/queue'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/redaksjonspult/queue'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/godkjenning/batch'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/ai-summaries'), false);
if (prevGq === undefined) delete process.env.FM_GODKJENNING_QUEUE_E2E;
else process.env.FM_GODKJENNING_QUEUE_E2E = prevGq;

const prevHenv = process.env.FM_ADMIN_HENVENDELSER_E2E;
process.env.FM_ADMIN_HENVENDELSER_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/henvendelser'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/henvendelser/innspill'), true);
if (prevHenv === undefined) delete process.env.FM_ADMIN_HENVENDELSER_E2E;
else process.env.FM_ADMIN_HENVENDELSER_E2E = prevHenv;

const prevBrukere = process.env.FM_ADMIN_BRUKERE_E2E;
process.env.FM_ADMIN_BRUKERE_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/brukere'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/brukere/users'), true);
if (prevBrukere === undefined) delete process.env.FM_ADMIN_BRUKERE_E2E;
else process.env.FM_ADMIN_BRUKERE_E2E = prevBrukere;

const prevCmd = process.env.FM_ADMIN_COMMAND_SEARCH_E2E;
process.env['FM_ADMIN_COMMAND_SEARCH_E2E'] = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-command-menu'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/command-search/actions'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/command-search-destinations'), true);
assert.equal(
  isFmAdminMiddlewarePublicPath('/api/e2e/command-search/hindsight/memories/x'),
  true,
);
if (prevCmd === undefined) delete process.env.FM_ADMIN_COMMAND_SEARCH_E2E;
else process.env.FM_ADMIN_COMMAND_SEARCH_E2E = prevCmd;

const prev2c = process.env.FM_ADMIN_MODERNIZATION_2C_E2E;
process.env.FM_ADMIN_MODERNIZATION_2C_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/modernization-2c'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/modernization-2c/reset'), true);
process.env.FM_ADMIN_MODERNIZATION_4A_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/modernization-4a'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/modernization-4a/reset'), true);
delete process.env.FM_ADMIN_MODERNIZATION_4A_E2E;
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/modernization-4a'), false);
if (prev2c === undefined) delete process.env.FM_ADMIN_MODERNIZATION_2C_E2E;
else process.env.FM_ADMIN_MODERNIZATION_2C_E2E = prev2c;

const prevMobile = process.env.FM_ADMIN_MOBILE_PHASE1_E2E;
process.env.FM_ADMIN_MOBILE_PHASE1_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-mobile-phase1'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/mobile-phase1/hindsight'), true);
if (prevMobile === undefined) delete process.env.FM_ADMIN_MOBILE_PHASE1_E2E;
else process.env.FM_ADMIN_MOBILE_PHASE1_E2E = prevMobile;

const prevDrift = process.env.FM_ADMIN_DRIFT_E2E;
(process.env as Record<string, string | undefined>).FM_ADMIN_DRIFT_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-drift'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/drift/uptime'), true);
if (prevDrift === undefined) delete process.env.FM_ADMIN_DRIFT_E2E;
else process.env.FM_ADMIN_DRIFT_E2E = prevDrift;

const prevDatakilder = process.env.FM_ADMIN_DATAKILDER_INDEKS_E2E;
(process.env as Record<string, string | undefined>).FM_ADMIN_DATAKILDER_INDEKS_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-datakilder-indeks'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/api/e2e/datakilder-indeks/ingestion'), true);
if (prevDatakilder === undefined) delete process.env.FM_ADMIN_DATAKILDER_INDEKS_E2E;
else process.env.FM_ADMIN_DATAKILDER_INDEKS_E2E = prevDatakilder;

console.log('lib/admin/middleware-public-paths.test.ts: ok');
const previousNotificationFixture = process.env.FM_ADMIN_NOTIFICATIONS_E2E;
delete process.env.FM_ADMIN_NOTIFICATIONS_E2E;
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-notifications'), false);
process.env.FM_ADMIN_NOTIFICATIONS_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-notifications'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-notifications/extra'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/notifications'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/notifications/unread-count'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/dashboard/admin/varsler'), false);
if (previousNotificationFixture === undefined) delete process.env.FM_ADMIN_NOTIFICATIONS_E2E;
else process.env.FM_ADMIN_NOTIFICATIONS_E2E = previousNotificationFixture;

const previousProposalFixture = process.env.FM_ADMIN_PROPOSAL_REVIEW_E2E;
delete process.env.FM_ADMIN_PROPOSAL_REVIEW_E2E;
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-proposal-item-review'), false);
process.env.FM_ADMIN_PROPOSAL_REVIEW_E2E = '1';
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-proposal-item-review'), true);
assert.equal(isFmAdminMiddlewarePublicPath('/e2e/admin-proposal-item-review/extra'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/dashboard/admin/innhold/sak-avstemninger/kilde/123456'), false);
assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/polls'), false);
if (previousProposalFixture === undefined) delete process.env.FM_ADMIN_PROPOSAL_REVIEW_E2E;
else process.env.FM_ADMIN_PROPOSAL_REVIEW_E2E = previousProposalFixture;
