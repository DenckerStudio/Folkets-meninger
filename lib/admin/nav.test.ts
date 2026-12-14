import assert from 'node:assert/strict';
import {
  ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  ADMIN_OPPGAVER_VIKUNJA_URL,
  adminNavIsActive,
  adminNavItems,
} from '@/lib/admin/nav';
import { routes } from '@/lib/routes';

const forslag = adminNavItems.find((item) => item.id === 'appens-fremtid');
assert.ok(forslag);
assert.equal(forslag.title, 'Appens fremtid');
assert.equal(forslag.status, 'active');
assert.equal(forslag.href, routes.adminForslag);

const innspill = adminNavItems.find((item) => item.id === 'innspill');
assert.ok(innspill);
assert.equal(innspill.title, 'Innspill');
assert.equal(innspill.href, routes.adminInnspill);
assert.equal(innspill.badgeCountKey, 'site_feedback_ny');

const brukere = adminNavItems.find((item) => item.id === 'brukere');
assert.ok(brukere);
assert.equal(brukere.status, 'active');
assert.equal(brukere.href, routes.adminBrukere);

const stemmePlus = adminNavItems.find((item) => item.id === 'stemme-plus');
assert.ok(stemmePlus);
assert.equal(stemmePlus.status, 'active');
assert.equal(stemmePlus.href, routes.adminStemmePlus);

const research = adminNavItems.find((item) => item.id === 'research');
assert.ok(research);
assert.equal(research.title, 'Research');
assert.equal(research.href, routes.adminResearch);

const kilder = adminNavItems.find((item) => item.id === 'kilder');
assert.ok(kilder);
assert.equal(kilder.href, routes.adminKilder);

const embeddings = adminNavItems.find((item) => item.id === 'embeddings');
assert.ok(embeddings);
assert.equal(embeddings.href, routes.adminEmbeddings);

const vurder = adminNavItems.find((item) => item.id === 'vurder');
assert.ok(vurder);
assert.equal(vurder.href, routes.adminVurder);

const oppgaver = adminNavItems.find((item) => item.id === 'oppgaver');
assert.ok(oppgaver);
assert.equal(oppgaver.href, ADMIN_OPPGAVER_VIKUNJA_URL);
assert.equal(oppgaver.external, true);
assert.equal(oppgaver.externalAriaLabel, ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL);
assert.equal(oppgaver.description, 'Åpnes i Vikunja');
assert.equal(adminNavItems.some((item) => item.id === 'blog'), false);
assert.equal(adminNavItems.some((item) => item.id === 'blogg'), false);

const omFolketsMeninger = adminNavItems.find((item) => item.id === 'om-folkets-meninger');
assert.ok(omFolketsMeninger);
assert.equal(omFolketsMeninger.title, 'Om Folkets Meninger');
assert.equal(omFolketsMeninger.status, 'active');
assert.equal(omFolketsMeninger.href, routes.adminBlogg);

const sakAvstemning = adminNavItems.find((item) => item.id === 'sak-avstemning');
assert.ok(sakAvstemning);
assert.equal(sakAvstemning.href, routes.adminSak);

const varsler = adminNavItems.find((item) => item.id === 'varsler');
assert.ok(varsler);
assert.equal(varsler.status, 'coming');
assert.equal(varsler.href, undefined);

assert.equal(adminNavIsActive(routes.adminForslag, routes.adminForslag), true);
assert.equal(adminNavIsActive(routes.adminReels, routes.adminForslag), false);

console.log('admin/nav.test.ts: ok');
