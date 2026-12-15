import assert from 'node:assert/strict';
import { resolvePublicKildeLink } from './public-kilde-link';

const st = resolvePublicKildeLink({ issueId: '103102' });
assert.ok(st);
assert.match(st!.href, /stortinget\.no/);
assert.equal(st!.external, true);

const appFallback = resolvePublicKildeLink({ issueId: 'research-topic:demo-tema' });
assert.ok(appFallback);
assert.match(appFallback!.href, /\/dashboard\/sak\/research-topic:/);
assert.equal(appFallback!.external, false);

const hearing = resolvePublicKildeLink({ hearingId: '10005964' });
assert.ok(hearing);
assert.match(hearing!.href, /stortinget\.no.*Horing/);

const regjering = resolvePublicKildeLink({
  storedUrl: 'https://www.regjeringen.no/id/PRP202520260094000DDDEPIS',
});
assert.equal(regjering?.href, 'https://www.regjeringen.no/id/PRP202520260094000DDDEPIS');

const appSak = resolvePublicKildeLink({
  issueId: '103102',
  storedUrl: 'https://www.folkets-meninger.no/dashboard/sak/103102',
});
assert.match(appSak?.href ?? '', /103102/);

console.log('lib/sources/public-kilde-link.test.ts: ok');