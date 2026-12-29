import assert from 'node:assert/strict';
import {
  ADMIN_LEGACY_PATH_REDIRECTS,
  adminHubRoutes,
  mapVurderQueryToGodkjenning,
  resolveAdminLegacyRedirect,
} from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

for (const row of ADMIN_LEGACY_PATH_REDIRECTS) {
  const search = row.sourcePath === '/dashboard/admin/vurder' ? '?fane=blogg&pollId=x' : '';
  const dest = resolveAdminLegacyRedirect(row.sourcePath, search);
  assert.ok(dest, `expected redirect for ${row.sourcePath}`);
  assert.notEqual(dest, row.sourcePath);
}

assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/statistikk', ''),
  null,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/blogg', ''),
  `${adminHubRoutes.innhold.publiseringsstudio}?fane=blogg`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/verktoy', '?tab=kortlenker'),
  `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/verktoy', ''),
  adminHubRoutes.driftOgHelse,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/hindsight', ''),
  `${adminHubRoutes.data.research}?verktoy=ai-minne`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/ord-vs-handling', ''),
  adminHubRoutes.innhold.ordVsHandling,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/sak', ''),
  adminHubRoutes.innhold.sak,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/sak/abc-123', ''),
  '/dashboard/admin/innhold/sak-avstemninger/abc-123',
);
const terskelRedirect = resolveAdminLegacyRedirect(
  '/dashboard/admin/innhold/terskel-kandidater',
  '?topic=abc',
);
assert.ok(terskelRedirect?.startsWith(`${adminHubRoutes.innhold.sak}?`));
if (terskelRedirect) {
  const params = new URLSearchParams(terskelRedirect.split('?')[1] ?? '');
  assert.equal(params.get('fane'), 'kandidater');
  assert.equal(params.get('topic'), 'abc');
}
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/research/cluster-1', ''),
  `${adminHubRoutes.data.research}/cluster-1`,
);
assert.equal(
  mapVurderQueryToGodkjenning('?fane=sammendrag'),
  `${adminHubRoutes.godkjenning}?type=sammendrag`,
);
assert.equal(
  mapVurderQueryToGodkjenning('?fane=reels&pollId=p1'),
  `${adminHubRoutes.godkjenning}?pollId=p1`,
);

assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/redaksjonspult', ''),
  adminHubRoutes.godkjenning,
);
assert.equal(
  resolveAdminLegacyRedirect(
    '/dashboard/admin/innhold/redaksjonspult/gjennomgang',
    '?item=blogginnlegg%3Aabc',
  ),
  `${adminHubRoutes.godkjenning}?item=blogginnlegg%3Aabc`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/vekkerklokke-rapport', ''),
  `${adminHubRoutes.godkjenning}?type=vekkerklokke-rapport`,
);
assert.equal(
  resolveAdminLegacyRedirect(
    '/dashboard/admin/innhold/vekkerklokke-rapport/rapport-uuid',
    '',
  ),
  null,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/oppgaver/under', ''),
  null,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/forslag/under', ''),
  null,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/research/topics/topic-1', ''),
  `${adminHubRoutes.data.research}/topics/topic-1`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/innspill', ''),
  `${adminHubRoutes.innhold.henvendelser}?fane=innspill`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/kontaktmeldinger', ''),
  `${adminHubRoutes.innhold.henvendelser}?fane=kontakt`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/kontaktmeldinger', '?status=ulest'),
  `${adminHubRoutes.innhold.henvendelser}?status=ulest&fane=kontakt`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/data/kilder', ''),
  `${adminHubRoutes.data.datakilderIndeks}?fane=kilder`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/data/embeddings', ''),
  `${adminHubRoutes.data.datakilderIndeks}?fane=embeddings`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/kilder', '?kilde=rss'),
  `${adminHubRoutes.data.datakilderIndeks}?kilde=rss&fane=kilder`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/embeddings', '?debug=1'),
  `${adminHubRoutes.data.datakilderIndeks}?debug=1&fane=embeddings`,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/oppfanget', '?q=test'),
  `${adminHubRoutes.data.research}?q=test`,
);

console.log('lib/admin/hub-routes.test.ts: ok');