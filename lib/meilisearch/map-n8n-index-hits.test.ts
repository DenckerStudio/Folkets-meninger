import assert from 'node:assert/strict';
import { routes } from '@/lib/routes';
import { meiliN8nIndexHitToPublicHit } from '@/lib/meilisearch/map-n8n-index-hits';

const issue = meiliN8nIndexHitToPublicHit('stortinget_issues', {
  id: '200329',
  source_id: '200329',
  short_title: 'Kort tittel',
  summary: 'Et sammendrag',
});
assert.ok(issue);
assert.equal(issue!.kind, 'sak');
assert.equal(issue!.href, routes.sak('200329'));
assert.equal(issue!.title, 'Kort tittel');

const hearing = meiliN8nIndexHitToPublicHit('stortinget_hearings', {
  id: 'h1',
  source_id: 'h1',
  tittel: 'Høring om klima',
  tema: 'Klima',
});
assert.ok(hearing);
assert.equal(hearing!.href, routes.horing('h1'));

const media = meiliN8nIndexHitToPublicHit('media_appearances', {
  id: 'm1',
  source_id: 'm1',
  politician_id: 'JGS',
  episode_title: 'Debatten',
  source: 'NRK Debatten',
});
assert.ok(media);
assert.equal(media!.kind, 'politiker_media');
assert.match(media!.href, /\/dashboard\/politikere\/JGS/);

const blog = meiliN8nIndexHitToPublicHit('blog_posts', {
  id: 'cms1',
  slug: 'mitt-innlegg',
  title: 'Mitt innlegg',
  excerpt: 'Utdrag',
  url: 'https://www.folkets-meninger.no/blogg/mitt-innlegg',
});
assert.ok(blog);
assert.equal(blog!.href, '/blogg/mitt-innlegg');

console.log('lib/meilisearch/map-n8n-index-hits.test.ts ok');