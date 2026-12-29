import assert from 'node:assert/strict';
import {
  ensureNewsletterBodyHtmlFromStudioFields,
  insertNewsletterHtmlBlock,
  renderNewsletterBlogItemBlock,
  renderStudioNewsletterBodyHtml,
} from '@/lib/admin/publishing-studio/newsletter-draft-html';

const baseItem = {
  id: 'blog:slug-a',
  kind: 'blog' as const,
  title: 'Tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: 'Teaser',
  eventDate: null,
};

const block = renderNewsletterBlogItemBlock(baseItem);

const fullDoc = `<!DOCTYPE html><html><body>
<table role="presentation" width="100%"><tr><td style="padding:16px;">
<table role="presentation" style="max-width:600px;"><tr><td style="padding:24px;">
<p>Ukentlig intro</p>
</td></tr></table>
<tr><td style="padding:12px;font-size:12px;">Du mottar dette som utkast fra Folkets Meninger.</td></tr>
</td></tr></table>
</body></html>`;

const withFooter = insertNewsletterHtmlBlock(fullDoc, block);
assert.ok(withFooter.indexOf(block) < withFooter.indexOf('Du mottar dette som utkast'));
assert.match(withFooter, /Ukentlig intro/);

const bodyOnly = `<html><body><div style="max-width:600px"><p>Innhold</p></div></body></html>`;
const beforeBodyClose = insertNewsletterHtmlBlock(bodyOnly, block);
assert.ok(beforeBodyClose.indexOf(block) < beforeBodyClose.indexOf('</body>'));

const n8nFragment = `<div style="max-width:600px;margin:0 auto;font-family:system-ui;">
<p>Ukens sak</p>
</div>`;
const beforeLastDiv = insertNewsletterHtmlBlock(n8nFragment, block);
assert.ok(beforeLastDiv.indexOf(block) < beforeLastDiv.indexOf('</div>'));
assert.match(beforeLastDiv, /max-width:600px/);

const renderedEmpty = ensureNewsletterBodyHtmlFromStudioFields({
  bodyHtml: '',
  introText: 'Intro',
  items: [baseItem],
});
assert.match(renderedEmpty, /Intro/);
assert.match(renderedEmpty, /Les blogginnlegget/);

const studio = renderStudioNewsletterBodyHtml({ introText: 'Hei', items: [baseItem] });
assert.match(studio, /max-width:600px/);

console.log('lib/admin/publishing-studio/newsletter-draft-html.test.ts: ok');