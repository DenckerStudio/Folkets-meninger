import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExternalArticleLinking } from '@/lib/blog/post-update-external-verify';
import { parseExternalArticleHtml } from '@/lib/blog/post-update-html-article';
import { resolveStortingetLinksFromHrefs } from '@/lib/blog/post-update-stortinget-links';

const fixture = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-10-l-article-header.html'),
  'utf8',
);
const parsed = parseExternalArticleHtml(fixture);
const trusted = ['Prop. 10 L (2026-2027)'];
const sakDetails = [{ id: 200132, henvisning: 'Prop. 10 L (2026–2027)' }];
const links = resolveStortingetLinksFromHrefs({
  hrefs: parsed.hrefs,
  relatedSakIds: ['200132'],
  relatedHoringIds: [],
  sakDetails,
});

const ok = evaluateExternalArticleLinking({
  articleHtml: fixture,
  parsed,
  trustedDocs: trusted,
  linkResolution: links,
});
assert.equal(ok.ok, true);

const wrongSubject = evaluateExternalArticleLinking({
  articleHtml: '<html><main><h1>Prop. 99 L (2026-2027)</h1></main></html>',
  parsed: parseExternalArticleHtml('<html><main><h1>Prop. 99 L (2026-2027)</h1></main></html>'),
  trustedDocs: trusted,
  linkResolution: { matchesPostSak: false, matchesPostHoring: false, prpMapsToPostDocument: false },
});
assert.equal(wrongSubject.ok, false);
if (!wrongSubject.ok) assert.equal(wrongSubject.certainty, 'mismatch');

const prpLink = resolveStortingetLinksFromHrefs({
  hrefs: parsed.hrefs.concat('https://www.stortinget.no/id/PRP/10/20262027/000'),
  relatedSakIds: ['200132'],
  relatedHoringIds: [],
  sakDetails,
});
assert.equal(prpLink.prpMapsToPostDocument, true);

console.log('post-update-external-verify.test.ts: ok');